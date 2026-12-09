import { lazy, Suspense, useEffect, useState } from 'react';
import { useStore } from './store';
import Home from './screens/Home';
import Routine from './screens/Routine';
import Settings from './screens/Settings';
const Progress = lazy(() => import('./screens/Progress'));
import Timer from './screens/Timer';

type Tab = 'home' | 'routine' | 'progress' | 'settings';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: 'Accueil', icon: '▶' },
  { id: 'routine', label: 'Routine', icon: '☰' },
  { id: 'progress', label: 'Progrès', icon: '↗' },
  { id: 'settings', label: 'Réglages', icon: '⚙' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const timer = useStore((s) => s.timer);
  const tick = useStore((s) => s.tick);

  useEffect(() => {
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [tick]);

  if (timer) return <Timer />;

  return (
    <div className="app">
      <main className="screen">
        {tab === 'home' && <Home />}
        {tab === 'routine' && <Routine />}
        {tab === 'progress' && <Suspense fallback={<p className="muted">Chargement…</p>}><Progress /></Suspense>}
        {tab === 'settings' && <Settings />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            <span className="tab-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
