import { useStore } from '../store';
import { currentBlock, nextAction } from '../lib/selectors';
import { tiktokStatus } from '../lib/tiktok';
import { formatHours } from '../lib/time';
import { unlockAudio } from '../lib/sound';

/** Écran plein affiché quand l'app est ouverte par le raccourci TikTok (?from=tiktok). */
export default function TikTokGate({ onClose }: { onClose: () => void }) {
  const st = useStore();
  const cur = currentBlock(st);
  const s = tiktokStatus(st);
  const block = cur?.block;
  const action = block ? nextAction(st, block.id) : undefined;

  if (st.timer) {
    const b = st.blocks[st.timer.block_id];
    return (
      <div className="gate" style={{ ['--c' as string]: b?.color ?? '#7c5cff' }}>
        <p className="label">Tu allais ouvrir TikTok</p>
        <h1 className="gate-title">Ta session {b ? `de ${b.name} ` : ''}est en cours.</h1>
        <div className="bottom-actions">
          <button className="btn primary huge" style={{ background: b?.color }} onClick={onClose}>Revenir à ma session</button>
        </div>
      </div>
    );
  }

  const start = () => {
    if (!block) return;
    unlockAudio();
    st.startSession(block.id, action?.text ?? block.goal);
    onClose();
  };

  return (
    <div className="gate" style={{ ['--c' as string]: block?.color ?? '#7c5cff' }}>
      <p className="label">Tu allais ouvrir TikTok</p>
      {block && cur?.status === 'now' ? (
        <>
          <h1 className="gate-title">C’est l’heure de {block.name}.</h1>
          {action && <p className="gate-sub">Première étape : {action.text}</p>}
        </>
      ) : (
        <>
          <h1 className="gate-title">{s.earned ? 'Tu l’as mérité.' : 'Pas de bloc en cours.'}</h1>
          {block && <p className="gate-sub">Prochain bloc : {block.name} à {block.start_time}.</p>}
        </>
      )}

      <div className={`gate-status ${s.earned ? 'ok' : ''}`}>
        {s.earned
          ? `✅ TikTok mérité : ${formatHours(+s.doneH.toFixed(1))} de travail aujourd’hui.`
          : `⏳ TikTok pas encore mérité : ${formatHours(+s.doneH.toFixed(1))} / ${formatHours(s.goalH)}. Encore ${formatHours(+s.leftH.toFixed(1))}.`}
      </div>

      <div className="bottom-actions">
        {block && (
          <button className="btn primary huge" style={{ background: block.color }} onClick={start}>
            Démarrer {cur?.status === 'now' ? 'la session' : block.name}
          </button>
        )}
        <button className="btn ghost" onClick={onClose}>{s.earned ? 'Fermer' : 'Plus tard'}</button>
      </div>
    </div>
  );
}
