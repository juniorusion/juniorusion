import { useStore } from '../store';
import Account from './Account';
import Notifications from './Notifications';

export default function Settings() {
  const st = useStore();
  return (
    <div className="stack">
      <h1>Réglages</h1>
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
