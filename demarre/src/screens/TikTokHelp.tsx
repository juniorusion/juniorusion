import { useState } from 'react';
import { useStore } from '../store';
import { tiktokUrl, workRange } from '../lib/tiktok';
import { formatHours } from '../lib/time';
import TikTokBadge from '../components/TikTokBadge';

export default function TikTokHelp({ onBack }: { onBack: () => void }) {
  const st = useStore();
  const range = workRange(st);
  const url = tiktokUrl();
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt('Copie cette adresse :', url);
    }
  };

  return (
    <div className="stack">
      <button className="link" onClick={onBack}>‹ Réglages</button>
      <h1>Bloquer TikTok</h1>
      <p className="muted">Une web app ne peut pas bloquer une autre app. On combine donc deux outils intégrés à l’iPhone.</p>

      <TikTokBadge />

      <div className="card">
        <div className="row between">
          <span>TikTok mérité après</span>
          <div className="stepper">
            <button onClick={() => st.setSettings({ tiktok_goal_hours: Math.max(0.5, st.settings.tiktok_goal_hours - 0.5) })}>−</button>
            <strong>{formatHours(st.settings.tiktok_goal_hours)}</strong>
            <button onClick={() => st.setSettings({ tiktok_goal_hours: Math.min(16, st.settings.tiktok_goal_hours + 0.5) })}>+</button>
          </div>
        </div>
        <p className="small muted">de travail dans la journée.</p>
      </div>

      <section className="card">
        <h2>1. Temps d’arrêt sur tes heures de travail</h2>
        <ol className="steps">
          <li>Ouvre <strong>Réglages</strong> → <strong>Temps d’écran</strong> (active-le si besoin).</li>
          <li>Touche <strong>Temps d’arrêt</strong> → active <strong>Programmé</strong>.</li>
          <li>Règle les horaires sur tes heures de travail{range ? <> : <strong>de {range.start} à {range.end}</strong></> : null} (tu peux choisir « Personnaliser les jours »).</li>
          <li>Active <strong>Bloquer pendant le temps d’arrêt</strong>.</li>
          <li>Reviens à Temps d’écran → <strong>Toujours autorisé</strong> : vérifie que <strong>TikTok n’y est pas</strong> (retire-le avec le « − »). Laisse Téléphone, Messages, et ajoute <strong>Safari</strong> pour que Démarre reste accessible.</li>
          <li>Conseil : <strong>Utiliser un code Temps d’écran</strong> et demande à quelqu’un de le choisir pour toi. Sinon, « Ignorer la limite » est à un tap.</li>
        </ol>
      </section>

      <section className="card">
        <h2>2. Raccourci : TikTok ouvre Démarre</h2>
        <ol className="steps">
          <li>Ouvre l’app <strong>Raccourcis</strong> → onglet <strong>Automatisation</strong> → <strong>+</strong> (ou « Nouvelle automatisation »).</li>
          <li>Choisis <strong>App</strong> → <strong>Choisir</strong> → coche <strong>TikTok</strong> → OK. Laisse <strong>Est ouverte</strong> coché.</li>
          <li>Sélectionne <strong>Exécuter immédiatement</strong> (et désactive « Avertir lors de l’exécution »), puis <strong>Suivant</strong>.</li>
          <li>Touche <strong>Nouvelle automatisation vide</strong> → <strong>Ajouter une action</strong> → cherche <strong>Ouvrir les URL</strong>.</li>
          <li>Colle cette adresse dans l’action, puis <strong>OK</strong> :</li>
        </ol>
        <div className="url-box">
          <code>{url}</code>
          <button className="btn small" onClick={() => void copy()}>{copied ? 'Copié ✓' : 'Copier'}</button>
        </div>
        <p className="small muted">
          À chaque ouverture de TikTok, Démarre s’ouvre avec l’écran « C’est l’heure de… » et ton statut TikTok.
          iOS ouvre cette adresse dans <strong>Safari</strong> (pas dans l’icône de l’app) : connecte-toi aussi une fois dans Safari (Réglages → Sauvegarde) pour y retrouver ta routine et tes heures.
        </p>
      </section>

      <button className="btn" onClick={() => { window.location.href = '/?from=tiktok'; }}>Voir l’écran « TikTok »</button>
    </div>
  );
}
