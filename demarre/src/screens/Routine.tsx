import { useState } from 'react';
import { useStore } from '../store';
import type { Block } from '../types';
import { SUBJECT_LABELS } from '../types';
import { sortedBlocks, totalPlannedMin } from '../lib/selectors';
import { formatDuration, formatHours, fromMinutes, toMinutes } from '../lib/time';
import { nowIso, uid } from '../lib/id';
import BlockEditor from './BlockEditor';

export default function Routine() {
  const st = useStore();
  const [editing, setEditing] = useState<{ block: Block; isNew?: boolean } | null>(null);
  const blocks = sortedBlocks(st);
  const totalH = totalPlannedMin(st) / 60;
  const avail = st.settings.available_hours;
  const over = totalH - avail;

  const newBlock = (): Block => {
    const last = blocks[blocks.length - 1];
    return {
      id: uid(), name: '', subject: 'autre',
      start_time: last ? fromMinutes(toMinutes(last.start_time) + last.duration_min) : '09:00',
      duration_min: 60, session_min: 50, break_min: 10, color: '#14b8a6', goal: '', updated_at: nowIso(),
    };
  };

  return (
    <div className="stack">
      <h1>Ma routine</h1>

      <div className="card">
        <div className="row between">
          <span>Heures disponibles / jour</span>
          <div className="stepper">
            <button onClick={() => st.setSettings({ available_hours: Math.max(1, avail - 0.5) })}>−</button>
            <strong>{formatHours(avail)}</strong>
            <button onClick={() => st.setSettings({ available_hours: Math.min(24, avail + 0.5) })}>+</button>
          </div>
        </div>
        <div className="row between">
          <span>Total des blocs</span>
          <strong className={over > 0 ? 'warn-text' : ''}>{formatHours(totalH)}</strong>
        </div>
        {over > 0 && (
          <p className="warn">⚠️ Ta routine dépasse de {formatHours(over)} tes heures disponibles. Raccourcis un bloc ou augmente tes heures.</p>
        )}
      </div>

      {blocks.map((b) => (
        <button key={b.id} className="block-row" style={{ ['--c' as string]: b.color }} onClick={() => setEditing({ block: b })}>
          <span className="time">{b.start_time}</span>
          <span className="grow">
            <strong>{b.name}</strong>
            <small>{SUBJECT_LABELS[b.subject]} · {formatDuration(b.duration_min * 60)} · {b.session_min}/{b.break_min} min</small>
          </span>
          <span className="chev">›</span>
        </button>
      ))}

      <button className="btn" onClick={() => setEditing({ block: newBlock(), isNew: true })}>+ Ajouter un bloc</button>
      <button className="btn ghost small" onClick={() => confirm('Remettre la routine par défaut ?') && st.resetRoutine()}>Routine par défaut</button>

      {editing && <BlockEditor block={editing.block} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </div>
  );
}
