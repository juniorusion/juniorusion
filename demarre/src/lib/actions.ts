import { useStore } from '../store';
import type { Block, MicroAction } from '../types';
import { actionsFor, levelOf } from './selectors';
import { nowIso, uid } from './id';

const make = (block: Block, text: string, position: number, level: number): MicroAction => ({
  id: uid(), block_id: block.id, text, done: false, level, position, created_at: nowIso(), updated_at: nowIso(),
});

/** Ajoute des micro-actions à la fin de la file du bloc. */
export function appendActions(block: Block, texts: string[]) {
  const st = useStore.getState();
  const level = levelOf(st, block.subject);
  const existing = actionsFor(st, block.id);
  let pos = existing.length ? Math.max(...existing.map((a) => a.position)) + 1 : 0;
  for (const t of texts) st.put('micro_actions', make(block, t, pos++, level));
}

/** Insère des étapes plus petites juste avant `action` (« Trop dur »). L'action d'origine reste après. */
export function insertBefore(block: Block, action: MicroAction, texts: string[]) {
  const st = useStore.getState();
  const list = actionsFor(st, block.id);
  const idx = list.findIndex((a) => a.id === action.id);
  const prev = idx > 0 ? list[idx - 1].position : action.position - 1;
  const step = (action.position - prev) / (texts.length + 1);
  texts.forEach((t, i) => st.put('micro_actions', make(block, t, prev + step * (i + 1), action.level)));
}

/** Les dernières actions terminées (contexte pour l'IA). */
export const recentDone = (blockId: string) =>
  actionsFor(useStore.getState(), blockId)
    .filter((a) => a.done)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
    .slice(0, 15)
    .map((a) => a.text);
