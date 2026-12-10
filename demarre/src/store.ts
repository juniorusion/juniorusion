import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Settings, TableName, Tables, TimerState, WorkSession } from './types';
import { defaultBlocks, defaultSettings } from './defaults';
import { nowIso, uid } from './lib/id';
import { localDate } from './lib/time';

type Coll<T> = Record<string, T>;

export interface State {
  settings: Settings;
  blocks: Coll<Tables['blocks']>;
  micro_actions: Coll<Tables['micro_actions']>;
  sessions: Coll<Tables['sessions']>;
  assessments: Coll<Tables['assessments']>;
  level_events: Coll<Tables['level_events']>;
  timer: TimerState | null;

  /** Lignes modifiées localement et pas encore envoyées : "table:id" → updated_at */
  outbox: Record<string, string>;
  settings_dirty: boolean;
  /** Synchro : dernier `synced_at` serveur reçu par table, et compte synchronisé. */
  last_pull: Partial<Record<TableName | 'settings', string>>;
  sync_user: string | null;

  put: <T extends TableName>(table: T, row: Tables[T]) => void;
  remove: (table: TableName, id: string) => void;
  setSettings: (patch: Partial<Omit<Settings, 'updated_at'>>) => void;
  resetRoutine: () => void;
  applyRemote: <T extends TableName>(table: T, rows: Tables[T][]) => void;

  startSession: (blockId: string, actionText: string) => void;
  togglePause: () => void;
  stopWork: () => void;
  tick: () => void;
  continueWork: () => void;
  nextSession: (resumeNote: string) => void;
  stop: (resumeNote: string) => void;
  skipBreak: () => void;
  closeTimer: () => void;
}

const byId = <T extends { id: string }>(rows: T[]): Coll<T> =>
  Object.fromEntries(rows.map((r) => [r.id, r]));

/** Temps écoulé dans la phase en cours (ms), pauses déduites. */
export const phaseElapsedMs = (t: TimerState, now = Date.now()) =>
  (t.paused_at ?? now) - t.phase_started_at - t.paused_total_ms;

export const phaseRemainingSec = (t: TimerState, now = Date.now()) =>
  t.phase_duration_sec - phaseElapsedMs(t, now) / 1000;

export const useStore = create<State>()(
  persist(
    (set, get) => {
      /** Ajoute le temps de la phase de travail en cours à la session. */
      const creditWork = (maxSec?: number) => {
        const { timer, sessions } = get();
        if (!timer || timer.phase !== 'work') return;
        const s = sessions[timer.session_id];
        if (!s) return;
        let sec = Math.round(phaseElapsedMs(timer) / 1000);
        if (maxSec !== undefined) sec = Math.min(sec, maxSec);
        get().put('sessions', { ...s, worked_sec: s.worked_sec + Math.max(0, sec), ended_at: nowIso() });
      };

      const saveNote = (note: string) => {
        const { timer, sessions } = get();
        if (!timer) return;
        const s = sessions[timer.session_id];
        if (s && note.trim() !== s.resume_note) get().put('sessions', { ...s, resume_note: note.trim() });
      };

      const blockOf = () => {
        const { timer, blocks } = get();
        return timer ? blocks[timer.block_id] : undefined;
      };

      return {
        settings: defaultSettings(),
        blocks: byId(defaultBlocks()),
        micro_actions: {},
        sessions: {},
        assessments: {},
        level_events: {},
        timer: null,
        outbox: {},
        settings_dirty: false,
        last_pull: {},
        sync_user: null,

        put: (table, row) => {
          const updated_at = nowIso();
          set((st) => ({
            [table]: { ...st[table], [row.id]: { ...row, updated_at } },
            outbox: { ...st.outbox, [`${table}:${row.id}`]: updated_at },
          }) as Partial<State>);
        },

        applyRemote: (table, rows) =>
          set((st) => {
            const coll = { ...(st[table] as Record<string, Tables[typeof table]>) };
            for (const r of rows) {
              if (st.outbox[`${table}:${r.id}`]) continue; // modif locale en attente : elle gagnera à l'envoi
              const local = coll[r.id];
              if (!local || Date.parse(r.updated_at) >= Date.parse(local.updated_at)) coll[r.id] = r;
            }
            return { [table]: coll } as Partial<State>;
          }),

        remove: (table, id) => {
          const row = get()[table][id];
          if (row) get().put(table, { ...row, deleted: true } as never);
        },

        setSettings: (patch) => set((st) => ({ settings: { ...st.settings, ...patch, updated_at: nowIso() }, settings_dirty: true })),

        resetRoutine: () => {
          Object.keys(get().blocks).forEach((id) => get().remove('blocks', id));
          defaultBlocks().forEach((b) => get().put('blocks', b));
        },

        startSession: (blockId, actionText) => {
          const block = get().blocks[blockId];
          if (!block) return;
          const today = localDate();
          const count = Object.values(get().sessions).filter(
            (s) => !s.deleted && s.block_id === blockId && s.date === today,
          ).length;
          const session: WorkSession = {
            id: uid(),
            block_id: blockId,
            date: today,
            started_at: nowIso(),
            ended_at: null,
            worked_sec: 0,
            action_text: actionText,
            resume_note: '',
            updated_at: nowIso(),
          };
          get().put('sessions', session);
          set({
            timer: {
              block_id: blockId,
              session_id: session.id,
              phase: 'work',
              phase_started_at: Date.now(),
              phase_duration_sec: block.session_min * 60,
              paused_at: null,
              paused_total_ms: 0,
              session_number: count + 1,
            },
          });
        },

        togglePause: () => {
          const t = get().timer;
          if (!t || (t.phase !== 'work' && t.phase !== 'break')) return;
          if (t.paused_at) set({ timer: { ...t, paused_total_ms: t.paused_total_ms + Date.now() - t.paused_at, paused_at: null } });
          else set({ timer: { ...t, paused_at: Date.now() } });
        },

        stopWork: () => {
          const t = get().timer;
          if (!t || t.phase !== 'work') return;
          creditWork(t.phase_duration_sec);
          set({ timer: { ...t, phase: 'work_done', paused_at: null } });
        },

        tick: () => {
          const t = get().timer;
          if (!t || t.paused_at) return;
          if ((t.phase === 'work' || t.phase === 'break') && phaseRemainingSec(t) <= 0) {
            if (t.phase === 'work') {
              creditWork(t.phase_duration_sec);
              set({ timer: { ...t, phase: 'work_done' } });
            } else {
              set({ timer: { ...t, phase: 'break_done' } });
            }
          }
        },

        continueWork: () => {
          const t = get().timer;
          const b = blockOf();
          if (!t || !b) return;
          const s = get().sessions[t.session_id];
          if (s) get().put('sessions', { ...s, ended_at: null });
          set({ timer: { ...t, phase: 'work', phase_started_at: Date.now(), phase_duration_sec: b.session_min * 60, paused_at: null, paused_total_ms: 0 } });
        },

        nextSession: (note) => {
          saveNote(note);
          const t = get().timer;
          const b = blockOf();
          if (!t || !b) return;
          if (b.break_min <= 0) return set({ timer: { ...t, phase: 'break_done' } });
          set({ timer: { ...t, phase: 'break', phase_started_at: Date.now(), phase_duration_sec: b.break_min * 60, paused_at: null, paused_total_ms: 0 } });
        },

        stop: (note) => {
          saveNote(note);
          set({ timer: null });
        },

        skipBreak: () => {
          const t = get().timer;
          if (t && t.phase === 'break') set({ timer: { ...t, phase: 'break_done' } });
        },

        closeTimer: () => set({ timer: null }),
      };
    },
    {
      name: 'demarre-v1',
      partialize: (s) => ({
        settings: s.settings,
        blocks: s.blocks,
        micro_actions: s.micro_actions,
        sessions: s.sessions,
        assessments: s.assessments,
        level_events: s.level_events,
        timer: s.timer,
        outbox: s.outbox,
        settings_dirty: s.settings_dirty,
        last_pull: s.last_pull,
        sync_user: s.sync_user,
      }),
    },
  ),
);
