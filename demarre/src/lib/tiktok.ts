import type { State } from '../store';
import { sortedBlocks, workedTodaySec } from './selectors';
import { fromMinutes, toMinutes } from './time';

/** TikTok « mérité » quand les heures faites aujourd'hui atteignent l'objectif réglé. */
export const tiktokStatus = (st: State) => {
  const doneH = workedTodaySec(st) / 3600;
  const goalH = st.settings.tiktok_goal_hours;
  return { earned: doneH >= goalH, doneH, goalH, leftH: Math.max(0, goalH - doneH) };
};

/** Plage de travail de la journée (début du premier bloc → fin du dernier). */
export const workRange = (st: State) => {
  const b = sortedBlocks(st);
  if (!b.length) return null;
  const start = toMinutes(b[0].start_time);
  const end = Math.max(...b.map((x) => toMinutes(x.start_time) + x.duration_min));
  return { start: fromMinutes(start), end: fromMinutes(Math.min(end, 1439)) };
};

export const tiktokUrl = () => `${window.location.origin}/?from=tiktok`;
