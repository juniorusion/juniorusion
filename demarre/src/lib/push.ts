import { supabase } from './supabase';

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const b64ToBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** Demande la permission (doit venir d'un tap), s'abonne et enregistre l'abonnement dans Supabase. */
export async function enablePush(): Promise<void> {
  if (!pushSupported()) throw new Error(isIOS() && !isStandalone()
    ? 'Sur iPhone, ajoute d’abord Démarre à l’écran d’accueil, puis ouvre-la depuis l’icône.'
    : 'Ce navigateur ne gère pas les notifications push.');
  if (!VAPID) throw new Error('Clé VAPID publique manquante (VITE_VAPID_PUBLIC_KEY).');
  if (!supabase) throw new Error('Supabase n’est pas configuré.');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Connecte-toi d’abord (Sauvegarde).');

  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications refusées. Réactive-les dans Réglages iPhone → Notifications → Démarre.');

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID) });
  const j = sub.toJSON();
  const { error } = await supabase.from('push_subscriptions').upsert(
    { user_id: session.user.id, endpoint: j.endpoint!, p256dh: j.keys!.p256dh, auth: j.keys!.auth, user_agent: navigator.userAgent },
    { onConflict: 'endpoint' },
  );
  if (error) throw new Error(error.message);
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  if (supabase) await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe();
}

export async function testPush(): Promise<number> {
  if (!supabase) throw new Error('Supabase n’est pas configuré.');
  const { data, error } = await supabase.functions.invoke('push', { body: {} });
  if (error) throw new Error(error.message);
  return (data as { sent: number }).sent;
}
