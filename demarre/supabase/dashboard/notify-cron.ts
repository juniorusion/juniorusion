// Version « un seul fichier » de supabase/functions/notify-cron, à coller dans l'éditeur du tableau de bord Supabase.
// Générée depuis le code source : modifie plutôt supabase/functions/ puis régénère.
import webpush from 'npm:web-push@3.6.7';
import { type SupabaseClient, createClient } from 'npm:@supabase/supabase-js@2';

// ---- (partagé : push) ----
webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:demarre@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

interface PushMessage {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

/** Envoie une notification à tous les appareils de l'utilisateur ; supprime les abonnements expirés. */
async function sendToUser(admin: SupabaseClient, userId: string, msg: PushMessage): Promise<number> {
  const { data: subs, error } = await admin.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', userId);
  if (error) throw error;
  let sent = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(msg),
          { TTL: 600, urgency: 'high' },
        );
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('id', s.id);
        else console.error('push', code, (e as Error).message);
      }
    }),
  );
  return sent;
}

// ---- fonction ----
// Edge Function « notify-cron » : appelée chaque minute par pg_cron (voir supabase/cron.sql).
// Envoie : début de chaque bloc, fin de session, fin de pause, rappel 15 min après le premier bloc.

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

/** Date et minute locales dans le fuseau de l'utilisateur. */
function localNow(tz: string, now = new Date()) {
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
        .formatToParts(now)
        .map((p) => [p.type, p.value]),
    );
  } catch {
    return localNow('Europe/Paris', now);
  }
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Envoie une seule fois par clé (journal notification_log). */
async function once(db: SupabaseClient, userId: string, key: string, msg: PushMessage) {
  const { data, error } = await db.from('notification_log').upsert({ user_id: userId, key }, { onConflict: 'user_id,key', ignoreDuplicates: true }).select();
  if (error) throw error;
  if (!data?.length) return false; // déjà envoyée
  await sendToUser(db, userId, msg);
  return true;
}

async function runForUser(userId: string) {
  const now = new Date();
  const [{ data: settings }, { data: blocks }, { data: timer }] = await Promise.all([
    admin.from('settings').select('timezone').eq('user_id', userId).maybeSingle(),
    admin.from('blocks').select('id, name, start_time, duration_min').eq('user_id', userId).eq('deleted', false),
    admin.from('live_timer').select('*').eq('user_id', userId).maybeSingle(),
  ]);
  const { date, minutes } = localNow(settings?.timezone ?? 'Europe/Paris', now);
  const sent: string[] = [];

  // 1) Début de bloc (fenêtre de 5 min pour tolérer un cron en retard)
  for (const b of blocks ?? []) {
    const delta = minutes - toMin(b.start_time);
    if (delta >= 0 && delta < 5) {
      const { data: next } = await admin.from('micro_actions').select('text').eq('user_id', userId).eq('block_id', b.id)
        .eq('done', false).eq('deleted', false).order('position').limit(1).maybeSingle();
      const ok = await once(admin, userId, `block:${b.id}:${date}`, {
        title: `C’est l’heure : ${b.name}`,
        body: next?.text ? `Prochaine action : ${next.text}` : 'Ouvre Démarre et lance ta première session.',
        url: '/',
        tag: 'block',
      });
      if (ok) sent.push(`block ${b.name}`);
    }
  }

  // 2) Fin de session / fin de pause
  if (timer?.phase && timer.ends_at) {
    const ends = new Date(timer.ends_at).getTime();
    if (ends <= now.getTime() && ends > now.getTime() - 15 * 60_000) {
      const isWork = timer.phase === 'work';
      const ok = await once(admin, userId, `timer:${timer.phase}:${timer.ends_at}`, isWork
        ? { title: `Session ${timer.session_number ?? ''} terminée ✅`, body: `${timer.block_name ?? ''} : continue, prends ta pause, ou note où reprendre.`, url: '/', tag: 'timer' }
        : { title: 'Pause terminée ⏱', body: `On repart : session ${(timer.session_number ?? 0) + 1} de ${timer.block_name ?? 'ton bloc'}.`, url: '/', tag: 'timer' });
      if (ok) sent.push(`timer ${timer.phase}`);
    }
  }

  // 3) Rappel si rien n'a démarré 15 min après le début du premier bloc
  const first = (blocks ?? []).map((b) => toMin(b.start_time)).sort((a, b) => a - b)[0];
  if (first !== undefined && minutes - first >= 15 && minutes - first < 180 && !timer?.phase) {
    const { count } = await admin.from('sessions').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('date', date).eq('deleted', false);
    if (!count) {
      const ok = await once(admin, userId, `reminder:${date}`, {
        title: 'Tu n’as pas encore démarré',
        body: 'Juste une session. Ouvre Démarre et appuie sur « Démarrer ».',
        url: '/',
        tag: 'reminder',
      });
      if (ok) sent.push('reminder');
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Interdit', { status: 403 });

  const { data: subs, error } = await admin.from('push_subscriptions').select('user_id');
  if (error) return new Response(error.message, { status: 500 });
  const users = [...new Set((subs ?? []).map((s) => s.user_id as string))];
  const result: Record<string, string[] | string> = {};
  for (const u of users) {
    try {
      result[u] = await runForUser(u);
    } catch (e) {
      console.error(u, e);
      result[u] = `erreur : ${(e as Error).message}`;
    }
  }
  return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } });
});
