import { useCallback, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useSocketEvent } from '../socket';
import { beep } from '../format';
import { TypeChip } from './Badges';
import { useToast } from './Toasts';

interface AlertMsg {
  incident: { id: number; zoneName: string; type: string; confidence: number; detectedAt: number; cameraId: string };
  urgent: boolean; escalated: boolean; title: string; reason?: string; onDuty?: string[]; latencyMs: number;
}

/** Real-time alert banner (Socket.io). Appears within a second of the edge event. */
export default function AlertOverlay({ onOpen }: { onOpen: (id: number) => void }) {
  const [alerts, setAlerts] = useState<AlertMsg[]>([]);
  const { user, can } = useAuth();
  const { fromError } = useToast();

  useSocketEvent<AlertMsg>('alert:new', useCallback((a) => {
    setAlerts((list) => [a, ...list.filter((x) => x.incident.id !== a.incident.id)].slice(0, 3));
    beep();
  }, []));
  useSocketEvent<{ id: number; state: string }>('incident:updated', useCallback((inc) => {
    if (!['DETECTED', 'ALERTED'].includes(inc.state)) setAlerts((list) => list.filter((a) => a.incident.id !== inc.id));
  }, []));

  const dismissBanner = (id: number) => setAlerts((l) => l.filter((a) => a.incident.id !== id));
  const respond = async (id: number) => {
    try {
      if (user?.role !== 'ADMIN' && can('CONFIRM_INCIDENT')) await api(`/incidents/${id}/review`, { method: 'POST' });
    } catch (e) { fromError(e); }
    dismissBanner(id);
    onOpen(id);
  };

  if (!alerts.length) return null;
  return (
    <div className="alert-stack">
      {alerts.map((a) => (
        <div key={a.incident.id} className={`alert-banner ${a.escalated ? 'escalated' : ''} type-bg-${a.incident.type}`}>
          <div className="alert-main">
            <TypeChip type={a.incident.type} big />
            <div>
              <div className="alert-title">{a.title}</div>
              <div className="alert-sub">
                Camera {a.incident.cameraId} · {Math.round(a.incident.confidence * 100)}% confidence{a.escalated ? '' : ` · delivered ${(a.latencyMs / 1000).toFixed(1)} s after detection`}
                {a.reason ? ` · ${a.reason}` : ''}
                {a.urgent && !a.escalated ? ' · security notified' : ''}
              </div>
            </div>
          </div>
          <div className="alert-actions">
            <button className="btn primary big" onClick={() => respond(a.incident.id)}>
              {user?.role === 'ADMIN' ? 'Open' : "I'm responding"}
            </button>
            <button className="btn ghost" onClick={() => dismissBanner(a.incident.id)}>Hide</button>
          </div>
        </div>
      ))}
    </div>
  );
}
