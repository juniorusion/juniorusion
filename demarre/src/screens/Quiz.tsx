import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import type { Assessment, Block, WorkSession } from '../types';
import { list, levelOf } from '../lib/selectors';
import { ai } from '../lib/ai';
import { recentDone } from '../lib/actions';
import { applyScore, PASS_SCORE, quizScore, totalScore } from '../lib/levels';
import { nowIso, uid } from '../lib/id';

/** Quiz + exercice de fin de session, corrigé par l'IA, avec auto-évaluation 1–5. */
export default function Quiz({ block, session }: { block: Block; session: WorkSession }) {
  const st = useStore();
  const a = list(st, 'assessments').find((x) => x.session_id === session.id);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [levelMsg, setLevelMsg] = useState('');
  const asked = useRef(false);

  const save = (next: Assessment) => st.put('assessments', next);

  const generate = async () => {
    setLoading(true); setErr('');
    try {
      const level = levelOf(useStore.getState(), block.subject);
      const r = await ai({ task: 'quiz', subject: block.subject, level, goal: block.goal, action: session.action_text, resume_note: session.resume_note, recent: recentDone(block.id) });
      save({
        id: uid(), session_id: session.id, subject: block.subject, level,
        quiz_score: null, exercise_score: null, total_score: null, self_rating: a?.self_rating ?? null,
        payload: { questions: r.questions.slice(0, 5), answers: [], exercise: r.exercise, submission: '' },
        created_at: nowIso(), updated_at: nowIso(),
      });
    } catch (e) { setErr((e as Error).message); }
    setLoading(false);
  };

  // Le quiz se génère tout seul la première fois que l'écran de fin s'affiche.
  useEffect(() => {
    if (!a && !asked.current) { asked.current = true; void generate(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const graded = a?.total_score != null;
  const qs = a?.payload.questions ?? [];
  const answers = a?.payload.answers ?? [];

  const setRating = (n: number) => {
    if (a) save({ ...a, self_rating: n });
    else save({ id: uid(), session_id: session.id, subject: block.subject, level: levelOf(st, block.subject), quiz_score: null, exercise_score: null, total_score: null, self_rating: n, payload: {}, created_at: nowIso(), updated_at: nowIso() });
  };

  const grade = async () => {
    if (!a?.payload.exercise) return;
    setLoading(true); setErr('');
    try {
      const r = await ai({ task: 'grade', subject: block.subject, level: a.level, goal: block.goal, questions: qs, answers, exercise: a.payload.exercise, submission: a.payload.submission ?? '' });
      const q = quizScore(a);
      const ex = Math.max(0, Math.min(100, Math.round(r.exercise_score)));
      const total = totalScore(q, ex);
      save({ ...a, quiz_score: q, exercise_score: ex, total_score: total, payload: { ...a.payload, feedback: r.feedback } });
      const { previous, level } = applyScore(block.subject, total);
      setLevelMsg(level > previous
        ? `🎉 Niveau ${level} débloqué ! Les prochaines tâches et exercices seront plus difficiles.`
        : `Révision au niveau ${level} : il faut ${PASS_SCORE} % pour monter.`);
    } catch (e) { setErr((e as Error).message); }
    setLoading(false);
  };

  return (
    <section className="quiz">
      <p className="label">Fin de session · niveau {a?.level ?? levelOf(st, block.subject)}</p>

      <div className="field">
        <span>Comment tu notes ta session ?</span>
        <div className="stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className={a?.self_rating === n ? 'sel' : ''} onClick={() => setRating(n)}>{n}</button>
          ))}
        </div>
      </div>

      {!qs.length && (
        <button className="btn" disabled={loading} onClick={() => void generate()}>
          {loading ? 'L’IA prépare ton quiz…' : 'Générer le quiz et l’exercice'}
        </button>
      )}

      {a && qs.map((q, i) => (
        <div key={i} className="q">
          <p className="q-title">{i + 1}. {q.question}</p>
          {q.choices.map((c, j) => {
            const cls = graded ? (j === q.answer_index ? 'right' : answers[i] === j ? 'wrong' : '') : answers[i] === j ? 'sel' : '';
            return (
              <button key={j} className={`choice ${cls}`} disabled={graded} onClick={() => {
                const next = [...answers]; next[i] = j;
                save({ ...a, payload: { ...a.payload, answers: next } });
              }}>{c}</button>
            );
          })}
          {graded && <p className="explain">{q.explanation}</p>}
        </div>
      ))}

      {a?.payload.exercise && (
        <div className="q">
          <p className="q-title">Exercice : {a.payload.exercise.title}</p>
          <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{a.payload.exercise.instructions}</p>
          <textarea
            className={a.payload.exercise.kind === 'code' ? 'code' : ''}
            rows={8}
            spellCheck={a.payload.exercise.kind !== 'code'}
            autoCapitalize={a.payload.exercise.kind === 'code' ? 'off' : 'sentences'}
            autoCorrect={a.payload.exercise.kind === 'code' ? 'off' : 'on'}
            readOnly={graded}
            placeholder={a.payload.exercise.kind === 'code' ? '# Ton code Python ici' : 'Ta réponse ici'}
            value={a.payload.submission ?? ''}
            onChange={(e) => save({ ...a, payload: { ...a.payload, submission: e.target.value } })}
          />
        </div>
      )}

      {a && qs.length > 0 && !graded && (
        <button className="btn primary" disabled={loading || answers.filter((x) => x !== undefined && x !== null).length < qs.length || !(a.payload.submission ?? '').trim()} onClick={() => void grade()}>
          {loading ? 'Correction en cours…' : 'Rendre et corriger'}
        </button>
      )}

      {graded && a && (
        <div className="stack">
          <div className="row between">
            <span className="score">{a.total_score} %</span>
            <span className="muted small">Quiz {a.quiz_score} % · Exercice {a.exercise_score} %</span>
          </div>
          {levelMsg && <p className="levelup">{levelMsg}</p>}
          {a.payload.feedback && <p className="feedback">{a.payload.feedback}</p>}
        </div>
      )}

      {err && <p className="warn">{err}</p>}
    </section>
  );
}
