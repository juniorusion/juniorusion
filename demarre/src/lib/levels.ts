import { useStore } from '../store';
import type { Assessment, Subject } from '../types';
import { levelOf } from './selectors';
import { nowIso, uid } from './id';

export const PASS_SCORE = 80;
export const MAX_LEVEL = 10;

/** Score total = moyenne du quiz et de l'exercice. */
export const totalScore = (quiz: number, exercise: number) => Math.round((quiz + exercise) / 2);

/**
 * Enregistre le résultat d'une évaluation et fait évoluer le niveau :
 * ≥ 80 % → niveau + 1 ; sinon on reste au même niveau (révision). Chaque évaluation laisse
 * une trace dans level_events, ce qui donne l'historique et la courbe de niveau.
 */
export function applyScore(subject: Subject, score: number): { previous: number; level: number } {
  const st = useStore.getState();
  const previous = levelOf(st, subject);
  const level = score >= PASS_SCORE ? Math.min(MAX_LEVEL, previous + 1) : previous;
  st.put('level_events', { id: uid(), subject, level, previous_level: previous, score, created_at: nowIso(), updated_at: nowIso() });
  return { previous, level };
}

export const quizScore = (a: Assessment) => {
  const qs = a.payload.questions ?? [];
  const ans = a.payload.answers ?? [];
  if (!qs.length) return 0;
  const ok = qs.filter((q, i) => ans[i] === q.answer_index).length;
  return Math.round((ok / qs.length) * 100);
};
