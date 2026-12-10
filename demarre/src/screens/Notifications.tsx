import { useEffect, useState } from 'react';
import { currentSubscription, disablePush, enablePush, isIOS, isStandalone, pushSupported, testPush } from '../lib/push';

export default function Notifications() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => { void currentSubscription().then((s) => setOn(!!s && Notification.permission === 'granted')); }, []);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setMsg('');
    try { await fn(); setMsg(ok); } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
    setOn(!!(await currentSubscription()));
  };

  const needInstall = isIOS() && !isStandalone();

  return (
    <div className="card">
      <h2>Notifications</h2>
      <p className="small muted">Début de chaque bloc, fin de session, fin de pause, et un rappel si tu n’as pas démarré 15 min après ton premier bloc.</p>

      {needInstall ? (
        <ol className="steps small">
          <li>Ouvre Démarre dans <strong>Safari</strong> (iOS 16.4 ou plus récent).</li>
          <li>Touche <strong>Partager</strong> (carré avec une flèche) → <strong>Sur l’écran d’accueil</strong> → Ajouter.</li>
          <li>Ouvre Démarre <strong>depuis l’icône</strong>, reviens ici et touche « Activer ».</li>
        </ol>
      ) : !pushSupported() ? (
        <p className="warn">Ce navigateur ne gère pas les notifications push.</p>
      ) : on ? (
        <div className="row">
          <span className="grow small">✅ Activées sur cet appareil</span>
          <button className="btn small" disabled={busy} onClick={() => void run(async () => { const n = await testPush(); if (!n) throw new Error('Aucun appareil abonné.'); }, 'Notification de test envoyée.')}>Tester</button>
          <button className="btn ghost small" disabled={busy} onClick={() => void run(disablePush, 'Notifications désactivées.')}>Couper</button>
        </div>
      ) : (
        <button className="btn primary" disabled={busy} onClick={() => void run(enablePush, 'Notifications activées ✅')}>Activer les notifications</button>
      )}
      {msg && <p className="small muted">{msg}</p>}
    </div>
  );
}
