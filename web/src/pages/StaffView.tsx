import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useSocketEvent } from '../socket';
import IncidentList, { type IncidentSummary } from '../components/IncidentList';
import IncidentDetail from '../components/IncidentDetail';
import { useToast } from '../components/Toasts';

/** Teacher-on-duty and Security view: my alerts + respond + write the report. */
export default function StaffView({ openIncident, onOpened }: { openIncident: number | null; onOpened: () => void }) {
  const { user } = useAuth();
  const { fromError } = useToast();
  const [items, setItems] = useState<IncidentSummary[]>([]);
  const [selected, setSelected] = useState<number | null>(null);

  const load = useCallback(() => { api<IncidentSummary[]>('/incidents').then(setItems).catch(fromError); }, [fromError]);
  useEffect(load, [load]);
  useSocketEvent('incident:updated', load);
  useSocketEvent('alert:new', load);
  useEffect(() => { if (openIncident) { setSelected(openIncident); load(); onOpened(); } }, [openIncident, onOpened, load]);

  const active = items.filter((i) => !['CLOSED', 'DISMISSED', 'APPROVED', 'PARENT_NOTIFIED'].includes(i.state));
  const past = items.filter((i) => !active.includes(i));

  return (
    <div className="split">
      <div className="split-left">
        <h2>My alerts</h2>
        <p className="muted small">
          {user?.role === 'SECURITY' ? 'You receive urgent alerts (fight, person down) and escalations.' : 'You receive alerts for the zones you are on duty for.'}
        </p>
        <IncidentList items={active} selected={selected} onSelect={setSelected} empty="No active alerts. Waiting for events…" />
        {past.length > 0 && (
          <>
            <h3 className="muted section-gap">Earlier</h3>
            <IncidentList items={past.slice(0, 8)} selected={selected} onSelect={setSelected} empty="" />
          </>
        )}
      </div>
      <div className="split-right">
        {selected ? <IncidentDetail id={selected} /> : <div className="panel empty big-empty">Select an alert, or wait for a new one to arrive.</div>}
      </div>
    </div>
  );
}
