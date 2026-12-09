import { useStore } from '../store';
import { tiktokStatus } from '../lib/tiktok';
import { formatHours } from '../lib/time';

export default function TikTokBadge({ onClick }: { onClick?: () => void }) {
  const st = useStore();
  const s = tiktokStatus(st);
  return (
    <button className={`tt-badge ${s.earned ? 'ok' : ''}`} onClick={onClick}>
      {s.earned ? '✅ TikTok mérité' : `⏳ TikTok : pas encore · ${formatHours(+s.doneH.toFixed(1))} / ${formatHours(s.goalH)}`}
    </button>
  );
}
