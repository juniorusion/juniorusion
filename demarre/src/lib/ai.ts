import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { Exercise, QuizQuestion, Subject } from '../types';

interface Ctx { subject: Subject; level: number; goal: string }

type Req =
  | ({ task: 'breakdown'; recent: string[] } & Ctx)
  | ({ task: 'simplify'; action: string } & Ctx)
  | ({ task: 'quiz'; action: string; resume_note: string; recent: string[] } & Ctx)
  | ({ task: 'grade'; questions: QuizQuestion[]; answers: number[]; exercise: Exercise; submission: string } & Ctx);

type Res<T extends Req['task']> = {
  breakdown: { actions: string[] };
  simplify: { steps: string[] };
  quiz: { questions: QuizQuestion[]; exercise: Exercise };
  grade: { exercise_score: number; feedback: string };
}[T];

/** Appelle l'Edge Function « ai ». La clé Anthropic reste côté serveur. */
export async function ai<R extends Req>(req: R): Promise<Res<R['task']>> {
  if (!supabase) throw new Error('L’IA a besoin de Supabase (voir SETUP.md).');
  if (!navigator.onLine) throw new Error('Pas de réseau : l’IA sera disponible au retour de la connexion.');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Connecte-toi (Réglages → Sauvegarde) pour utiliser l’IA.');
  const { data, error } = await supabase.functions.invoke('ai', { body: req });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null);
      throw new Error(body?.error ?? 'Erreur de l’IA');
    }
    throw new Error(error.message);
  }
  return data as Res<R['task']>;
}
