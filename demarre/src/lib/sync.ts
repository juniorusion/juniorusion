import { supabase } from './supabase';
import { useStore } from '../store';
import type { Settings, TableName, Tables } from '../types';

const TABLES: TableName[] = ['blocks', 'micro_actions', 'sessions', 'assessments', 'level_events'];

export type SyncStatus = { state: 'off' | 'idle' | 'syncing' | 'error' | 'offline'; at?: number; error?: string };
let status: SyncStatus = { state: supabase ? 'idle' : 'off' };
const listeners = new Set<() => void>();
const setStatus = (s: SyncStatus) => { status = s; listeners.forEach((l) => l()); };
export const getSyncStatus = () => status;
export const onSyncStatus = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const maxIso = (a: string | undefined, b: string) => (!a || Date.parse(b) > Date.parse(a) ? b : a);

/** Retire les colonnes serveur avant de stocker en local. */
const strip = <T,>(row: Record<string, unknown>): T => {
  const { user_id: _u, synced_at: _s, ...rest } = row;
  return rest as T;
};

let running: Promise<void> | null = null;
let again = false;

/** Envoie les modifs locales puis récupère celles du serveur. Sans effet hors ligne / non connecté. */
export function syncNow(): Promise<void> {
  if (running) { again = true; return running; }
  running = doSync().finally(() => {
    running = null;
    if (again) { again = false; void syncNow(); }
  });
  return running;
}

async function doSync() {
  if (!supabase) return;
  if (!navigator.onLine) return setStatus({ state: 'offline' });
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return setStatus({ state: 'idle' });
  const userId = session.user.id;
  setStatus({ state: 'syncing' });

  try {
    const store = useStore;
    // Nouveau compte sur cet appareil : on repart d'une synchro complète.
    if (store.getState().sync_user !== userId) await firstSync(userId);

    // 1) ENVOI
    const st = store.getState();
    const entries = Object.entries(st.outbox);
    for (const table of TABLES) {
      const mine = entries.filter(([k]) => k.startsWith(`${table}:`));
      if (!mine.length) continue;
      const rows = mine
        .map(([k]) => (st[table] as Record<string, Tables[TableName]>)[k.slice(table.length + 1)])
        .filter(Boolean)
        .map((r) => ({ ...r, user_id: userId }));
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await supabase.from(table).upsert(rows.slice(i, i + 500), { onConflict: 'id' });
        if (error) throw error;
      }
      // On ne retire que ce qui n'a pas été re-modifié pendant l'envoi.
      store.setState((s) => {
        const outbox = { ...s.outbox };
        for (const [k, v] of mine) if (outbox[k] === v) delete outbox[k];
        return { outbox };
      });
    }
    if (st.settings_dirty) {
      const { error } = await supabase.from('settings').upsert({ ...st.settings, user_id: userId }, { onConflict: 'user_id' });
      if (error) throw error;
      if (store.getState().settings.updated_at === st.settings.updated_at) store.setState({ settings_dirty: false });
    }

    // 2) RÉCEPTION (incrémentale sur synced_at, heure serveur)
    for (const table of TABLES) {
      const since = store.getState().last_pull[table];
      let q = supabase.from(table).select('*').order('synced_at', { ascending: true }).limit(1000);
      if (since) q = q.gt('synced_at', since);
      const { data, error } = await q;
      if (error) throw error;
      if (!data?.length) continue;
      store.getState().applyRemote(table, data.map((r) => strip<Tables[typeof table]>(r)));
      const last = data[data.length - 1].synced_at as string;
      store.setState((s) => ({ last_pull: { ...s.last_pull, [table]: maxIso(s.last_pull[table], last) } }));
      if (data.length === 1000) again = true; // il en reste
    }
    const { data: remoteSettings, error } = await supabase.from('settings').select('*').maybeSingle();
    if (error) throw error;
    if (remoteSettings && !store.getState().settings_dirty) {
      const rs = strip<Settings>(remoteSettings);
      rs.available_hours = Number(rs.available_hours);
      rs.tiktok_goal_hours = Number(rs.tiktok_goal_hours);
      if (Date.parse(rs.updated_at) >= Date.parse(store.getState().settings.updated_at)) store.setState({ settings: rs });
    }
    setStatus({ state: 'idle', at: Date.now() });
  } catch (e) {
    console.error('Synchro', e);
    setStatus({ state: 'error', error: e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e) });
  }
}

/**
 * Première synchro de ce compte sur cet appareil.
 * - Si le serveur a déjà une routine, elle remplace la routine par défaut locale jamais modifiée.
 * - Toutes les autres données locales sont mises dans la file d'envoi.
 */
async function firstSync(userId: string) {
  if (!supabase) return;
  const { count, error } = await supabase.from('blocks').select('id', { count: 'exact', head: true });
  if (error) throw error;
  useStore.setState((s) => {
    const outbox = { ...s.outbox };
    const blocks = { ...s.blocks };
    for (const table of TABLES) {
      for (const row of Object.values(s[table] as Record<string, Tables[TableName]>)) {
        const key = `${table}:${row.id}`;
        if (table === 'blocks' && (count ?? 0) > 0 && !s.outbox[key]) {
          delete blocks[row.id]; // bloc par défaut jamais touché : la routine du serveur fait foi
          continue;
        }
        outbox[key] = row.updated_at;
      }
    }
    return { outbox, blocks, last_pull: {}, sync_user: userId, settings_dirty: (count ?? 0) === 0 || s.settings_dirty };
  });
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Synchro différée (regroupe les modifs rapprochées). */
export const scheduleSync = (ms = 2000) => {
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), ms);
};

/** Branche la synchro automatique : démarrage, retour réseau, retour au premier plan, chaque modif. */
export function startAutoSync() {
  if (!supabase) return;
  void syncNow();
  window.addEventListener('online', () => void syncNow());
  window.addEventListener('offline', () => setStatus({ state: 'offline' }));
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && void syncNow());
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN') void syncNow();
  });
  let prevOutbox = useStore.getState().outbox;
  let prevDirty = useStore.getState().settings_dirty;
  useStore.subscribe((s) => {
    if (s.outbox !== prevOutbox || s.settings_dirty !== prevDirty) {
      const grew = Object.keys(s.outbox).some((k) => s.outbox[k] !== prevOutbox[k]) || (s.settings_dirty && !prevDirty);
      prevOutbox = s.outbox;
      prevDirty = s.settings_dirty;
      if (grew) scheduleSync();
    }
  });
  setInterval(() => void syncNow(), 5 * 60_000);
}
