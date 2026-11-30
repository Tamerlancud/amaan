import { StateBadge, TypeChip } from './Badges';
import { fmtDateTime, timeAgo } from '../format';

export interface IncidentSummary {
  id: number; zoneName: string; cameraId: string; type: string; confidence: number; state: string;
  assignedName: string | null; detectedAt: number; escalatedAt: number | null; outcome: string | null;
}

export default function IncidentList({ items, selected, onSelect, empty }: {
  items: IncidentSummary[]; selected: number | null; onSelect: (id: number) => void; empty: string;
}) {
  if (!items.length) return <div className="empty">{empty}</div>;
  return (
    <ul className="incident-list">
      {items.map((i) => (
        <li key={i.id} className={`incident-row ${selected === i.id ? 'selected' : ''} ${['ALERTED', 'DETECTED'].includes(i.state) ? 'pulse' : ''}`} onClick={() => onSelect(i.id)}>
          <div className="row-top">
            <TypeChip type={i.type} />
            <StateBadge state={i.state} />
          </div>
          <div className="row-title">#{i.id} · {i.zoneName}</div>
          <div className="muted small">
            {Date.now() - i.detectedAt < 86_400_000 ? timeAgo(i.detectedAt) : fmtDateTime(i.detectedAt)} · {Math.round(i.confidence * 100)}% confidence
            {i.escalatedAt ? <span className="escalated"> · escalated</span> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
