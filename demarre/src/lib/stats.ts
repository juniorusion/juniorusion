import type { State } from '../store';
import type { Subject } from '../types';
import { SUBJECT_LABELS } from '../types';
import { list, sortedBlocks, workedByBlock } from './selectors';
import { addDays, localDate, startOfWeek } from './time';

export type Period = 'day' | 'week' | 'month';

/** Jours (YYYY-MM-DD) de la période, jusqu'à aujourd'hui inclus. */
export function periodDays(period: Period, today = new Date()): string[] {
  let start: Date;
  if (period === 'day') start = today;
  else if (period === 'week') start = startOfWeek(today);
  else start = new Date(today.getFullYear(), today.getMonth(), 1);
  const out: string[] = [];
  for (let d = new Date(start); localDate(d) <= localDate(today); d = addDays(d, 1)) out.push(localDate(d));
  return out;
}

/** Heures faites vs objectif par bloc, sur la période (objectif = durée du bloc × jours écoulés). */
export function hoursVsGoal(st: State, period: Period) {
  const days = periodDays(period);
  const worked: Record<string, number> = {};
  for (const d of days) for (const [id, sec] of Object.entries(workedByBlock(st, d))) worked[id] = (worked[id] ?? 0) + sec;
  return sortedBlocks(st).map((b) => ({
    id: b.id,
    name: b.name,
    color: b.color,
    fait: +((worked[b.id] ?? 0) / 3600).toFixed(2),
    objectif: +((b.duration_min * days.length) / 60).toFixed(2),
  }));
}

/** Une ligne par jour : { day, [blockId]: heures }. */
export function dailyHours(st: State, period: Period) {
  const blocks = sortedBlocks(st);
  return periodDays(period).map((d) => {
    const w = workedByBlock(st, d);
    const row: Record<string, number | string> = { day: d.slice(8) + '/' + d.slice(5, 7) };
    for (const b of blocks) row[b.id] = +((w[b.id] ?? 0) / 3600).toFixed(2);
    return row;
  });
}

export function scores(st: State, period: Period) {
  const days = new Set(periodDays(period));
  return list(st, 'assessments')
    .filter((a) => a.total_score != null && days.has(localDate(new Date(a.created_at))))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((a, i) => ({
      i: i + 1,
      label: new Date(a.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }),
      subject: SUBJECT_LABELS[a.subject],
      score: a.total_score as number,
      auto: a.self_rating,
    }));
}

/** Courbe de niveau : une série par matière, un point par évaluation (tout l'historique). */
export function levelSeries(st: State) {
  const events = list(st, 'level_events').sort((a, b) => a.created_at.localeCompare(b.created_at));
  const subjects = [...new Set(events.map((e) => e.subject))] as Subject[];
  const current: Partial<Record<Subject, number>> = {};
  const rows = events.map((e, i) => {
    current[e.subject] = e.level;
    return { i: i + 1, date: new Date(e.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }), ...current };
  });
  return { subjects, rows };
}

/** Jours avec au moins 5 min de travail cette semaine. */
export function activeDaysThisWeek(st: State) {
  return periodDays('week').filter((d) => Object.values(workedByBlock(st, d)).reduce((a, b) => a + b, 0) >= 300).length;
}

export const subjectColor = (st: State, s: Subject) =>
  sortedBlocks(st).find((b) => b.subject === s)?.color ?? '#9a9aaa';
