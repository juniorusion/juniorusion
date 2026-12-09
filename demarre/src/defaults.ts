import type { Block, Settings } from './types';
import { nowIso, uid } from './lib/id';

type Seed = Omit<Block, 'id' | 'updated_at'>;

const SEED: Seed[] = [
  { name: 'Sport', subject: 'sport', start_time: '07:00', duration_min: 120, session_min: 50, break_min: 10, color: '#ef4444', goal: 'Faire 2 h de sport : renforcement + cardio.' },
  { name: 'Apprentissage IA / informatique', subject: 'ia', start_time: '09:30', duration_min: 240, session_min: 50, break_min: 10, color: '#3b82f6', goal: 'Apprendre Python et les bases de l’IA : construire de petits scripts qui appellent une API.' },
  { name: 'Business', subject: 'business', start_time: '14:00', duration_min: 120, session_min: 50, break_min: 10, color: '#f59e0b', goal: 'Construire mon outil IA de publication TikTok / Facebook (heure protégée : pas d’interruption).' },
  { name: 'Montage vidéo', subject: 'montage', start_time: '16:15', duration_min: 120, session_min: 50, break_min: 10, color: '#a855f7', goal: 'Progresser en montage vidéo : rythme, coupes, sous-titres, Shorts.' },
  { name: 'Anglais', subject: 'anglais', start_time: '18:30', duration_min: 240, session_min: 25, break_min: 5, color: '#22c55e', goal: 'Atteindre un anglais courant : vocabulaire, compréhension orale, écriture.' },
];

export const defaultBlocks = (): Block[] =>
  SEED.map((b) => ({ ...b, id: uid(), updated_at: nowIso() }));

export const defaultSettings = (): Settings => ({
  available_hours: 10,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris',
  tiktok_goal_hours: 6,
  updated_at: nowIso(),
});

export const BLOCK_COLORS = ['#ef4444', '#f97316', '#f59e0b', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899'];
