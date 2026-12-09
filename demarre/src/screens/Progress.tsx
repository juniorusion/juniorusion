import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../store';
import { LEARNING_SUBJECTS, SUBJECT_LABELS } from '../types';
import { levelOf, sortedBlocks } from '../lib/selectors';
import { activeDaysThisWeek, dailyHours, hoursVsGoal, levelSeries, scores, subjectColor, type Period } from '../lib/stats';
import { formatHours } from '../lib/time';
import { PASS_SCORE } from '../lib/levels';

const AXIS = { stroke: '#5a5a68', tick: { fill: '#9a9aaa', fontSize: 12 }, tickLine: false };
const GRID = <CartesianGrid stroke="#23232d" vertical={false} />;
const TIP = {
  contentStyle: { background: '#1f1f29', border: '1px solid #2a2a36', borderRadius: 10, color: '#f4f4f6', fontSize: 13 },
  labelStyle: { color: '#9a9aaa' },
  itemStyle: { color: '#f4f4f6' },
  cursor: { fill: 'rgba(255,255,255,0.04)' },
};
const h = (v: unknown) => formatHours(Number(v));

const PERIODS: { id: Period; label: string }[] = [
  { id: 'day', label: 'Jour' },
  { id: 'week', label: 'Semaine' },
  { id: 'month', label: 'Mois' },
];

export default function Progress() {
  const st = useStore();
  const [period, setPeriod] = useState<Period>('week');
  const blocks = sortedBlocks(st);
  const vs = hoursVsGoal(st, period);
  const daily = dailyHours(st, period);
  const sc = scores(st, period);
  const lv = levelSeries(st);
  const active = activeDaysThisWeek(st);
  const totalDone = vs.reduce((a, b) => a + b.fait, 0);
  const totalGoal = vs.reduce((a, b) => a + b.objectif, 0);

  return (
    <div className="stack">
      <h1>Progrès</h1>

      <div className="tiles">
        <div className="tile">
          <span className="tile-num">{active}<small> / 7</small></span>
          <span className="muted small">jours actifs cette semaine</span>
        </div>
        <div className="tile">
          <span className="tile-num">{formatHours(+totalDone.toFixed(1))}</span>
          <span className="muted small">sur {formatHours(+totalGoal.toFixed(1))} prévues ({PERIODS.find((p) => p.id === period)!.label.toLowerCase()})</span>
        </div>
      </div>

      <div className="segmented">
        {PERIODS.map((p) => (
          <button key={p.id} className={period === p.id ? 'sel' : ''} onClick={() => setPeriod(p.id)}>{p.label}</button>
        ))}
      </div>

      <section className="card">
        <h2>Heures par bloc vs objectif</h2>
        <ResponsiveContainer width="100%" height={Math.max(160, vs.length * 52)}>
          <BarChart data={vs} layout="vertical" margin={{ left: 0, right: 12, top: 4, bottom: 4 }} barGap={2} barCategoryGap="22%">
            <XAxis type="number" {...AXIS} tickFormatter={(v) => `${v} h`} />
            <YAxis type="category" dataKey="name" {...AXIS} width={96} tick={{ fill: '#c9c9d4', fontSize: 12 }} />
            <Tooltip {...TIP} formatter={h} />
            <Bar dataKey="objectif" name="Objectif" fill="#33333f" radius={[0, 4, 4, 0]} />
            <Bar dataKey="fait" name="Fait" radius={[0, 4, 4, 0]}>
              {vs.map((d) => <Cell key={d.id} fill={d.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="muted small">Barre grise = objectif sur la période (jours écoulés), barre colorée = fait.</p>
      </section>

      {period !== 'day' && (
        <section className="card">
          <h2>Heures par jour</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={daily} margin={{ left: -18, right: 4, top: 8 }}>
              {GRID}
              <XAxis dataKey="day" {...AXIS} interval="preserveStartEnd" />
              <YAxis {...AXIS} allowDecimals={false} />
              <Tooltip {...TIP} formatter={h} />
              <ReferenceLine y={st.settings.available_hours} stroke="#9a9aaa" strokeDasharray="4 4" />
              {blocks.map((b, i) => (
                <Bar key={b.id} dataKey={b.id} name={b.name} stackId="h" fill={b.color} stroke="#15151c" strokeWidth={1}
                  radius={i === blocks.length - 1 ? [4, 4, 0, 0] : 0} />
              ))}
              <Legend wrapperStyle={{ fontSize: 12, color: '#c9c9d4' }} iconType="circle" iconSize={8} />
            </BarChart>
          </ResponsiveContainer>
          <p className="muted small">Pointillés = tes heures disponibles ({formatHours(st.settings.available_hours)}).</p>
        </section>
      )}

      <section className="card">
        <h2>Scores des quiz</h2>
        {sc.length ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={sc} margin={{ left: -18, right: 8, top: 8 }}>
              {GRID}
              <XAxis dataKey="i" {...AXIS} tickFormatter={(i) => sc[i - 1]?.label ?? ''} minTickGap={24} />
              <YAxis domain={[0, 100]} {...AXIS} ticks={[0, 50, 80, 100]} />
              <Tooltip {...TIP} formatter={(v) => `${v} %`} labelFormatter={(i) => { const r = sc[Number(i) - 1]; return r ? `${r.label} · ${r.subject}` : ''; }} />
              <ReferenceLine y={PASS_SCORE} stroke="#16a34a" strokeDasharray="4 4" label={{ value: 'niveau +1', fill: '#9a9aaa', fontSize: 11, position: 'insideBottomRight' }} />
              <Line dataKey="score" name="Score" stroke="#7c5cff" strokeWidth={2} dot={{ r: 4, fill: '#7c5cff', stroke: '#15151c', strokeWidth: 2 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p className="muted small">Pas encore de quiz corrigé sur cette période.</p>
        )}
      </section>

      <section className="card">
        <h2>Niveaux</h2>
        <div className="levels">
          {LEARNING_SUBJECTS.map((s) => (
            <div key={s} className="level-pill" style={{ ['--c' as string]: subjectColor(st, s) }}>
              <span className="dot" /> {SUBJECT_LABELS[s]} <strong>niv. {levelOf(st, s)}</strong>
            </div>
          ))}
        </div>
        {lv.rows.length ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={lv.rows} margin={{ left: -24, right: 8, top: 8 }}>
              {GRID}
              <XAxis dataKey="i" {...AXIS} tickFormatter={(i) => lv.rows[i - 1]?.date ?? ''} minTickGap={24} />
              <YAxis domain={[1, 10]} {...AXIS} allowDecimals={false} ticks={[1, 3, 5, 7, 10]} />
              <Tooltip {...TIP} formatter={(v) => `niveau ${v}`} labelFormatter={(i) => lv.rows[Number(i) - 1]?.date ?? ''} />
              {lv.subjects.map((s) => (
                <Line key={s} type="stepAfter" dataKey={s} name={SUBJECT_LABELS[s]} stroke={subjectColor(st, s)} strokeWidth={2} dot={{ r: 4, strokeWidth: 0, fill: subjectColor(st, s) }} connectNulls />
              ))}
              {lv.subjects.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p className="muted small">La courbe apparaîtra après ton premier quiz corrigé.</p>
        )}
      </section>
    </div>
  );
}
