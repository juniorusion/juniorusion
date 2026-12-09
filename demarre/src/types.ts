// Les noms de champs sont en snake_case pour correspondre 1:1 aux colonnes Supabase.

export type Subject = 'sport' | 'montage' | 'ia' | 'business' | 'anglais' | 'autre';

/** Matières qui ont un quiz + exercice à la fin de chaque session. */
export const LEARNING_SUBJECTS: Subject[] = ['montage', 'ia', 'business', 'anglais'];

export const SUBJECT_LABELS: Record<Subject, string> = {
  sport: 'Sport',
  montage: 'Montage vidéo',
  ia: 'IA / informatique',
  business: 'Business',
  anglais: 'Anglais',
  autre: 'Autre',
};

interface Row {
  id: string;
  updated_at: string;
  deleted?: boolean;
}

export interface Block extends Row {
  name: string;
  subject: Subject;
  start_time: string; // "HH:MM"
  duration_min: number;
  session_min: number;
  break_min: number;
  color: string;
  goal: string; // objectif de fond, découpé en micro-actions par l'IA
}

export interface MicroAction extends Row {
  block_id: string;
  text: string;
  done: boolean;
  level: number;
  position: number;
  created_at: string;
}

export interface WorkSession extends Row {
  block_id: string;
  date: string; // YYYY-MM-DD (date locale)
  started_at: string;
  ended_at: string | null;
  worked_sec: number;
  action_text: string;
  resume_note: string;
}

export interface QuizQuestion {
  question: string;
  choices: string[];
  answer_index: number;
  explanation: string;
}

export interface Exercise {
  title: string;
  instructions: string;
  kind: 'code' | 'texte';
}

export interface Assessment extends Row {
  session_id: string;
  subject: Subject;
  level: number;
  quiz_score: number | null; // 0-100
  exercise_score: number | null; // 0-100
  total_score: number | null; // 0-100
  self_rating: number | null; // 1-5
  payload: {
    questions?: QuizQuestion[];
    answers?: number[];
    exercise?: Exercise;
    submission?: string;
    feedback?: string;
  };
  created_at: string;
}

export interface LevelEvent extends Row {
  subject: Subject;
  level: number;
  previous_level: number;
  score: number;
  created_at: string;
}

export interface Settings {
  available_hours: number;
  timezone: string;
  tiktok_goal_hours: number;
  updated_at: string;
}

export interface Tables {
  blocks: Block;
  micro_actions: MicroAction;
  sessions: WorkSession;
  assessments: Assessment;
  level_events: LevelEvent;
}
export type TableName = keyof Tables;

export type TimerPhase = 'work' | 'work_done' | 'break' | 'break_done';

export interface TimerState {
  block_id: string;
  session_id: string; // session de travail en cours (ou dernière terminée)
  phase: TimerPhase;
  phase_started_at: number; // ms epoch
  phase_duration_sec: number;
  paused_at: number | null;
  paused_total_ms: number;
  session_number: number; // 1, 2, 3… dans ce bloc aujourd'hui
}
