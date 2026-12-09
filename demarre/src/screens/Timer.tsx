import { useEffect, useRef, useState } from 'react';
import { phaseRemainingSec, useStore } from '../store';
import { formatClock, formatDuration } from '../lib/time';
import { useNow } from '../lib/hooks';
import { ding } from '../lib/sound';
import { nextAction } from '../lib/selectors';
import { LEARNING_SUBJECTS } from '../types';
import Quiz from './Quiz';

export default function Timer() {
  useNow(500);
  const st = useStore();
  const t = st.timer!;
  const block = st.blocks[t.block_id];
  const session = st.sessions[t.session_id];
  const [note, setNote] = useState(session?.resume_note ?? '');

  // Son à chaque fin de phase
  const prevPhase = useRef(t.phase);
  useEffect(() => {
    if (prevPhase.current !== t.phase && (t.phase === 'work_done' || t.phase === 'break_done')) ding();
    prevPhase.current = t.phase;
  }, [t.phase]);

  if (!block) {
    return (
      <div className="timer center stack">
        <p>Ce bloc n’existe plus.</p>
        <button className="btn" onClick={st.closeTimer}>Fermer</button>
      </div>
    );
  }

  const remaining = phaseRemainingSec(t);
  const progress = 1 - remaining / t.phase_duration_sec;
  const paused = !!t.paused_at;
  const style = { ['--c' as string]: block.color, ['--p' as string]: String(Math.min(1, Math.max(0, progress))) };

  if (t.phase === 'work' || t.phase === 'break') {
    const isBreak = t.phase === 'break';
    return (
      <div className={`timer ${isBreak ? 'is-break' : ''}`} style={style}>
        <p className="label">{isBreak ? 'Pause' : `Session ${t.session_number} · ${block.name}`}</p>
        <h2 className="timer-action">{isBreak ? 'Lève-toi, bois de l’eau, respire.' : session?.action_text}</h2>
        <div className="clock-wrap">
          <div className="clock">{formatClock(remaining)}</div>
          <div className="bar"><div className="bar-fill" /></div>
          {paused && <p className="muted">En pause</p>}
        </div>
        <div className="bottom-actions">
          <button className="btn huge" onClick={st.togglePause}>{paused ? 'Reprendre' : 'Pause'}</button>
          {isBreak ? (
            <button className="btn ghost" onClick={st.skipBreak}>Passer la pause</button>
          ) : (
            <button className="btn ghost" onClick={st.stopWork}>Terminer maintenant</button>
          )}
        </div>
      </div>
    );
  }

  if (t.phase === 'break_done') {
    const next = nextAction(st, block.id);
    return (
      <div className="timer" style={style}>
        <p className="label">Pause terminée</p>
        <h1 className="action-text">On repart : session {t.session_number + 1}</h1>
        {next && <p className="resume">Prochaine action : {next.text}</p>}
        {session?.resume_note && <p className="resume">↪ Où reprendre : {session.resume_note}</p>}
        <div className="bottom-actions">
          <button className="btn primary huge" style={{ background: block.color }} onClick={() => st.startSession(block.id, next?.text ?? session?.action_text ?? block.goal)}>
            Démarrer la session
          </button>
          <button className="btn ghost" onClick={() => st.stop('')}>Stop pour l’instant</button>
        </div>
      </div>
    );
  }

  // work_done
  return (
    <div className="timer done" style={style}>
      <p className="label">Session {t.session_number} terminée</p>
      <h1 className="action-text">Bien joué 💪</h1>
      <p className="muted">{formatDuration(session?.worked_sec ?? 0)} travaillées sur « {session?.action_text} »</p>

      <label className="field">
        <span>Où reprendre la prochaine fois ?</span>
        <input value={note} placeholder="Ex. : exercice 4, ligne 32" onChange={(e) => setNote(e.target.value)} />
      </label>

      <div className="three">
        <button className="btn" onClick={() => { st.nextSession(note); st.continueWork(); }}>Continuer</button>
        <button className="btn primary" style={{ background: block.color }} onClick={() => st.nextSession(note)}>
          Session suivante
          <small>{block.break_min} min de pause</small>
        </button>
        <button className="btn ghost" onClick={() => st.stop(note)}>Stop</button>
      </div>

      {session && LEARNING_SUBJECTS.includes(block.subject) && <Quiz block={block} session={session} />}
    </div>
  );
}
