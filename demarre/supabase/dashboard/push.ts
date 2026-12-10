// Version « un seul fichier » de supabase/functions/push, à coller dans l'éditeur du tableau de bord Supabase.
// Générée depuis le code source : modifie plutôt supabase/functions/ puis régénère.
import webpush from 'npm:web-push@3.6.7';
import { type User, createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

// ---- (partagé : cors) ----
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// ---- (partagé : auth) ----
/**
 * Vérifie l'utilisateur à partir du JWT envoyé par l'app.
 * Si le secret ALLOWED_EMAIL est défini, seul cet email est accepté (protège ta clé Anthropic).
 */
async function requireUser(req: Request): Promise<User | Response> {
  const authHeader = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await supabase.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (error || !data.user) return new Response('Non connecté', { status: 401 });
  const allowed = Deno.env.get('ALLOWED_EMAIL');
  if (allowed && data.user.email?.toLowerCase() !== allowed.toLowerCase()) {
    return new Response('Utilisateur non autorisé', { status: 403 });
  }
  return data.user;
}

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
// Edge Function « push » : notification de test envoyée depuis l'app (Réglages).

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const user = await requireUser(req);
  if (user instanceof Response) return json({ error: await user.text() }, user.status);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    const sent = await sendToUser(admin, user.id, {
      title: 'Démarre 🔔',
      body: 'Les notifications fonctionnent. On s’y met ?',
      url: '/',
      tag: 'test',
    });
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
