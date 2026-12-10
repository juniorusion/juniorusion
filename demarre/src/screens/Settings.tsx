import { useState } from 'react';
import { useStore } from '../store';
import TikTokHelp from './TikTokHelp';
import Account from './Account';
import Notifications from './Notifications';

export default function Settings() {
  const st = useStore();
  const [page, setPage] = useState<'main' | 'tiktok'>(() => (sessionStorage.getItem('demarre-page') === 'tiktok' ? 'tiktok' : 'main'));
  const go = (p: 'main' | 'tiktok') => { sessionStorage.setItem('demarre-page', p); setPage(p); window.scrollTo(0, 0); };
  if (page === 'tiktok') return <TikTokHelp onBack={() => go('main')} />;
  return (
    <div className="stack">
      <h1>Réglages</h1>
      <button className="block-row" style={{ ['--c' as string]: '#ff0050' }} onClick={() => go('tiktok')}>
        <span className="grow"><strong>Bloquer TikTok</strong><small>Temps d’écran + Raccourcis, pas à pas</small></span>
        <span className="chev">›</span>
      </button>
      <Account />
      <Notifications />
      <div className="card">
        <label className="field"><span>Fuseau horaire (pour les notifications)</span>
          <input value={st.settings.timezone} onChange={(e) => st.setSettings({ timezone: e.target.value })} />
        </label>
      </div>
    </div>
  );
}
