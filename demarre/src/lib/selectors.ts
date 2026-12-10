import type { Block, MicroAction, Subject, TableName, Tables } from '../types';
import type { State } from '../store';
import { phaseElapsedMs } from '../store';
import { localDate, nowMinutes, toMinutes } from './time';

export const list = <T extends TableName>(st: State, table: T): Tables[T][] =>
  Object.values(st[table] as Record<string, Tables[T]>).filter((r) => !r.deleted);

export const sortedBlocks = (st: State): Block[] =>
  list(st, 'blocks').sort((a, b) => toMinutes(a.start_time) - toMinutes(b.start_time));

export const totalPlannedMin = (st: State) =>
  list(st, 'blocks').reduce((sum, b) => sum + b.duration_min, 0);

export type BlockStatus = { block: Block; status: 'now' | 'next' | 'done'; startsInMin: number };

/** Bloc en cours, sinon le prochain de la journée, sinon le premier (demain). */
export const currentBlock = (st: State, d: Date = new Date()): BlockStatus | null => {
  const blocks = sortedBlocks(st);
  if (!blocks.length) return null;
  const now = nowMinutes(d);
  for (const b of blocks) {
    const s = toMinutes(b.start_time);
    if (now >= s && now < s + b.duration_min) return { block: b, status: 'now', startsInMin: 0 };
  }
  const next = blocks.find((b) => toMinutes(b.start_time) > now);
  if (next) return { block: next, status: 'next', startsInMin: toMinutes(next.start_time) - now };
  return { block: blocks[0], status: 'done', startsInMin: toMinutes(blocks[0].start_time) + 1440 - now };
};

export const actionsFor = (st: State, blockId: string): MicroAction[] =>
  list(st, 'micro_actions')
    .filter((a) => a.block_id === blockId)
    .sort((a, b) => a.position - b.position);

export const nextAction = (st: State, blockId: string) => actionsFor(st, blockId).find((a) => !a.done);

export const lastResumeNote = (st: State, blockId: string) =>
  list(st, 'sessions')
    .filter((s) => s.block_id === blockId && s.resume_note)
    .sort((a, b) => b.started_at.localeCompare(a.started_at))[0]?.resume_note ?? '';

/** Secondes travaillées par bloc sur un jour donné, timer en cours compris. */
export const workedByBlock = (st: State, date = localDate()): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const s of list(st, 'sessions')) if (s.date === date) out[s.block_id] = (out[s.block_id] ?? 0) + s.worked_sec;
  const t = st.timer;
  if (t && t.phase === 'work' && date === localDate()) {
    out[t.block_id] = (out[t.block_id] ?? 0) + Math.min(t.phase_duration_sec, phaseElapsedMs(t) / 1000);
  }
  return out;
};

export const workedTodaySec = (st: State) =>
  Object.values(workedByBlock(st)).reduce((a, b) => a + b, 0);

export const levelOf = (st: State, subject: Subject): number => {
  const ev = list(st, 'level_events')
    .filter((e) => e.subject === subject)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return ev?.level ?? 1;
};
