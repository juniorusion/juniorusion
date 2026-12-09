import { useState } from 'react';
import { useStore } from '../store';
import { actionsFor, currentBlock, lastResumeNote, nextAction, sortedBlocks, workedByBlock, workedTodaySec } from '../lib/selectors';
import { formatDuration, fromMinutes, toMinutes } from '../lib/time';
import { useNow } from '../lib/hooks';
import { nowIso, uid } from '../lib/id';
import { unlockAudio } from '../lib/sound';
import { levelOf } from '../lib/selectors';

export default function Home() {
  useNow(30_000);
  const st = useStore();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState('');

  const auto = currentBlock(st);
  const block = (chosenId && st.blocks[chosenId] && !st.blocks[chosenId].deleted ? st.blocks[chosenId] : null) ?? auto?.block;

  if (!block) {
    return (
      <div className="stack center">
        <h1>Aucun bloc</h1>
        <p className="muted">Ajoute un bloc dans l’onglet Routine.</p>
      </div>
    );
  }

  const action = nextAction(st, block.id);
  const resume = lastResumeNote(st, block.id);
  const worked = workedByBlock(st)[block.id] ?? 0;
  const end = fromMinutes(toMinutes(block.start_time) + block.duration_min);
  const isAuto = !chosenId || chosenId === auto?.block.id;

  let statusText = `${block.start_time} – ${end}`;
  if (isAuto && auto) {
    if (auto.status === 'now') statusText = `En cours · jusqu’à ${end}`;
    else if (auto.status === 'next') statusText = `Commence à ${block.start_time} (dans ${formatDuration(auto.startsInMin * 60)})`;
    else statusText = `Demain à ${block.start_time}`;
  }

  const addAction = () => {
    const text = draft.trim();
    if (!text) return;
    const existing = actionsFor(st, block.id);
    st.put('micro_actions', {
      id: uid(),
      block_id: block.id,
      text,
      done: false,
      level: levelOf(st, block.subject),
      position: existing.length ? Math.max(...existing.map((a) => a.position)) + 1 : 0,
      created_at: nowIso(),
      updated_at: nowIso(),
    });
    setDraft('');
  };

  const start = () => {
    unlockAudio();
    st.startSession(block.id, action?.text ?? block.goal);
  };

  return (
    <div className="home">
      <button className="block-chip" style={{ ['--c' as string]: block.color }} onClick={() => setPicking(!picking)}>
        <span className="dot" />
        <span className="block-name">{block.name}</span>
        <span className="chev">▾</span>
      </button>
      <p className="muted small">
        {statusText} · {formatDuration(worked)} / {formatDuration(block.duration_min * 60)} aujourd’hui
      </p>

      {picking && (
        <div className="picker">
          {sortedBlocks(st).map((b) => (
            <button key={b.id} onClick={() => { setChosenId(b.id === auto?.block.id ? null : b.id); setPicking(false); }}>
              <span className="dot" style={{ background: b.color }} /> {b.start_time} · {b.name}
            </button>
          ))}
        </div>
      )}

      <section className="action-zone">
        <p className="label">Prochaine action</p>
        {action ? (
          <>
            <h1 className="action-text">{action.text}</h1>
            <button className="link" onClick={() => st.put('micro_actions', { ...action, done: true })}>✓ C’est fait, action suivante</button>
          </>
        ) : (
          <div className="stack">
            <h1 className="action-text muted-strong">Quelle est la plus petite chose concrète à faire ?</h1>
            <div className="row">
              <input value={draft} placeholder="Ex. : ouvrir le cours, chapitre 3" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addAction()} />
              <button className="btn" onClick={addAction}>Ajouter</button>
            </div>
          </div>
        )}
        {resume && <p className="resume">↪ Où reprendre : {resume}</p>}
      </section>

      <div className="bottom-actions">
        <button className="btn primary huge" style={{ background: block.color }} onClick={start}>
          Démarrer la session
        </button>
        <p className="muted small center">
          {block.session_min} min de travail · {block.break_min} min de pause · {formatDuration(workedTodaySec(st))} travaillées aujourd’hui
        </p>
      </div>
    </div>
  );
}
