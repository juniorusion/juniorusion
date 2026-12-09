import { useState } from 'react';
import type { Block, Subject } from '../types';
import { SUBJECT_LABELS } from '../types';
import { BLOCK_COLORS } from '../defaults';
import { useStore } from '../store';

interface Props {
  block: Block;
  isNew?: boolean;
  onClose: () => void;
}

export default function BlockEditor({ block, isNew, onClose }: Props) {
  const put = useStore((s) => s.put);
  const remove = useStore((s) => s.remove);
  const [b, setB] = useState<Block>(block);
  const set = <K extends keyof Block>(k: K, v: Block[K]) => setB((x) => ({ ...x, [k]: v }));
  const num = (v: string, min = 0) => Math.max(min, Math.round(Number(v) || 0));

  const save = () => {
    if (!b.name.trim()) return;
    put('blocks', { ...b, name: b.name.trim() });
    onClose();
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>{isNew ? 'Nouveau bloc' : 'Modifier le bloc'}</h2>

        <label className="field"><span>Nom</span>
          <input value={b.name} onChange={(e) => set('name', e.target.value)} />
        </label>

        <label className="field"><span>Matière (pour l’IA, les quiz et les niveaux)</span>
          <select value={b.subject} onChange={(e) => set('subject', e.target.value as Subject)}>
            {Object.entries(SUBJECT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>

        <div className="grid2">
          <label className="field"><span>Début</span>
            <input type="time" value={b.start_time} onChange={(e) => set('start_time', e.target.value || '00:00')} />
          </label>
          <label className="field"><span>Durée (min)</span>
            <input type="number" inputMode="numeric" min={5} step={15} value={b.duration_min} onChange={(e) => set('duration_min', num(e.target.value, 5))} />
          </label>
          <label className="field"><span>Session (min)</span>
            <input type="number" inputMode="numeric" min={1} value={b.session_min} onChange={(e) => set('session_min', num(e.target.value, 1))} />
          </label>
          <label className="field"><span>Pause (min)</span>
            <input type="number" inputMode="numeric" min={0} value={b.break_min} onChange={(e) => set('break_min', num(e.target.value))} />
          </label>
        </div>

        <label className="field"><span>Objectif (découpé en micro-actions)</span>
          <textarea rows={3} value={b.goal} onChange={(e) => set('goal', e.target.value)} />
        </label>

        <div className="field"><span>Couleur</span>
          <div className="colors">
            {BLOCK_COLORS.map((c) => (
              <button key={c} aria-label={c} className={c === b.color ? 'sel' : ''} style={{ background: c }} onClick={() => set('color', c)} />
            ))}
          </div>
        </div>

        <div className="row">
          {!isNew && <button className="btn danger" onClick={() => { if (confirm(`Supprimer « ${block.name} » ?`)) { remove('blocks', block.id); onClose(); } }}>Supprimer</button>}
          <span className="grow" />
          <button className="btn ghost" onClick={onClose}>Annuler</button>
          <button className="btn primary" onClick={save}>Enregistrer</button>
        </div>
      </div>
    </div>
  );
}
