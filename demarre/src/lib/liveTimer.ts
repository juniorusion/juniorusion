import { supabase } from './supabase';
import { phaseRemainingSec, useStore } from '../store';
import type { TimerState } from '../types';

/**
 * Recopie l'état du timer dans la table live_timer, pour que la fonction planifiée
 * puisse notifier la fin de session / de pause même quand l'app est fermée.
 */
async function push(t: TimerState | null) {
  if (!supabase || !navigator.onLine) return;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;
  const running = t && (t.phase === 'work' || t.phase === 'break') && !t.paused_at;
  const block = t ? useStore.getState().blocks[t.block_id] : undefined;
  const row = {
    user_id: session.user.id,
    phase: running ? t!.phase : null,
    ends_at: running ? new Date(Date.now() + phaseRemainingSec(t!) * 1000).toISOString() : null,
    block_name: block?.name ?? null,
    session_number: t?.session_number ?? null,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from('live_timer').upsert(row, { onConflict: 'user_id' });
  if (error) console.warn('live_timer', error.message);
}

const sig = (t: TimerState | null) => (t ? `${t.session_id}|${t.phase}|${t.phase_started_at}|${t.paused_at ?? ''}|${t.paused_total_ms}` : 'none');

export function startLiveTimerSync() {
  if (!supabase) return;
  let last = sig(useStore.getState().timer);
  void push(useStore.getState().timer);
  useStore.subscribe((s) => {
    const now = sig(s.timer);
    if (now !== last) {
      last = now;
      void push(s.timer);
    }
  });
  window.addEventListener('online', () => void push(useStore.getState().timer));
}
