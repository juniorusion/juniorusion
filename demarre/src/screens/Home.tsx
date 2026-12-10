import { useState } from 'react';
import { useStore } from '../store';
import { actionsFor, currentBlock, lastResumeNote, levelOf, list, nextAction, sortedBlocks, workedByBlock, workedTodaySec } from '../lib/selectors';
import { formatDuration, fromMinutes, localDate, toMinutes } from '../lib/time';
import { useNow } from '../lib/hooks';
import { nowIso, uid } from '../lib/id';
import { unlockAudio } from '../lib/sound';
import { ai } from '../lib/ai';
import { appendActions, insertBefore, recentDone } from '../lib/actions';
import Quiz from './Quiz';
import TikTokBadge from '../components/TikTokBadge';

export default function Home() {
  useNow(30_000);
  const st = useStore();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<'' | 'breakdown' | 'simplify'>('');
  const [err, setErr] = useState('');
  const [showQueue, setShowQueue] = useState(false);
  const [quizFor, setQuizFor] = useState<string | null>(null);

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

  const level = levelOf(st, block.subject);
  const ctx = { subject: block.subject, level, goal: block.goal };

  const breakdown = async () => {
    setBusy('breakdown'); setErr('');
    try {
      const r = await ai({ task: 'breakdown', ...ctx, recent: recentDone(block.id) });
      appendActions(block, r.actions);
    } catch (e) { setErr((e as Error).message); }
    setBusy('');
  };

  const tooHard = async () => {
    if (!action) return;
    setBusy('simplify'); setErr('');
    try {
      const r = await ai({ task: 'simplify', ...ctx, action: action.text });
      insertBefore(block, action, r.steps);
    } catch (e) { setErr((e as Error).message); }
    setBusy('');
  };

  const queue = actionsFor(st, block.id).filter((a) => !a.done);

  // Quiz générés aujourd'hui mais pas encore rendus (ex. : tu as appuyé sur Stop).
  const today = localDate();
  const pendingQuiz = list(st, 'assessments').find((a) => a.total_score == null && a.payload.questions?.length && st.sessions[a.session_id]?.date === today);
  const quizSession = quizFor ? st.sessions[quizFor] : undefined;
  const quizBlock = quizSession ? st.blocks[quizSession.block_id] : undefined;

  const start = () => {
    unlockAudio();
    st.startSession(block.id, action?.text ?? block.goal);
  };

  return (
    <div className="home">
      <TikTokBadge />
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
            <div className="row wrap">
              <button className="link" onClick={() => st.put('micro_actions', { ...action, done: true })}>✓ C’est fait</button>
              <button className="link" onClick={() => setShowQueue(!showQueue)}>☰ File ({queue.length})</button>
            </div>
          </>
        ) : (
          <div className="stack">
            <h1 className="action-text muted-strong">Quelle est la plus petite chose concrète à faire ?</h1>
            <div className="row">
              <input value={draft} placeholder="Ex. : ouvrir le cours, chapitre 3" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addAction()} />
              <button className="btn" onClick={addAction}>Ajouter</button>
            </div>
            {block.goal && (
              <button className="btn" disabled={!!busy} onClick={() => void breakdown()}>
                {busy === 'breakdown' ? 'L’IA découpe ton objectif…' : '✨ Découper mon objectif en micro-actions'}
              </button>
            )}
          </div>
        )}
        {showQueue && action && (
          <div className="queue">
            {queue.map((a) => (
              <div key={a.id} className="queue-item">
                <span className="grow">{a.text}</span>
                <button className="link" aria-label="Supprimer" onClick={() => st.remove('micro_actions', a.id)}>✕</button>
              </div>
            ))}
            <div className="row">
              <input value={draft} placeholder="Ajouter une action" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addAction()} />
              <button className="btn small" onClick={addAction}>+</button>
            </div>
            <button className="btn small" disabled={!!busy} onClick={() => void breakdown()}>
              {busy === 'breakdown' ? 'Génération…' : `✨ Nouvelles actions (niveau ${level})`}
            </button>
          </div>
        )}
        {err && <p className="warn">{err}</p>}
        {resume && <p className="resume">↪ Où reprendre : {resume}</p>}
      </section>

      {pendingQuiz && (
        <button className="btn" onClick={() => setQuizFor(pendingQuiz.session_id)}>📝 Quiz de fin de session à rendre</button>
      )}
      {quizSession && quizBlock && (
        <div className="sheet-backdrop" onClick={() => setQuizFor(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="row between"><h2>{quizBlock.name}</h2><button className="link" onClick={() => setQuizFor(null)}>Fermer</button></div>
            <Quiz block={quizBlock} session={quizSession} />
          </div>
        </div>
      )}

      <div className="bottom-actions">
        <button className="btn primary huge" style={{ background: block.color }} onClick={start}>
          Démarrer la session
        </button>
        {action && (
          <button className="btn ghost" disabled={!!busy} onClick={() => void tooHard()}>
            {busy === 'simplify' ? 'L’IA découpe en plus petit…' : 'Trop dur'}
          </button>
        )}
        <p className="muted small center">
          {block.session_min} min de travail · {block.break_min} min de pause · {formatDuration(workedTodaySec(st))} travaillées aujourd’hui
        </p>
      </div>
    </div>
  );
}
