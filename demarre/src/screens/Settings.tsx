import { useStore } from '../store';

export default function Settings() {
  const st = useStore();
  return (
    <div className="stack">
      <h1>Réglages</h1>
      <div className="card">
        <label className="field"><span>Fuseau horaire</span>
          <input value={st.settings.timezone} onChange={(e) => st.setSettings({ timezone: e.target.value })} />
        </label>
      </div>
    </div>
  );
}
