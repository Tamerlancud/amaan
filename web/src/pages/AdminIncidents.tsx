import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useSocketEvent } from '../socket';
import IncidentList, { type IncidentSummary } from '../components/IncidentList';
import IncidentDetail from '../components/IncidentDetail';
import { useToast } from '../components/Toasts';

export default function AdminIncidents({ selected, onSelect }: { selected: number | null; onSelect: (id: number) => void }) {
  const { fromError } = useToast();
  const [items, setItems] = useState<IncidentSummary[]>([]);
  const [showClosed, setShowClosed] = useState(false);
  const load = useCallback(() => { api<IncidentSummary[]>('/incidents').then(setItems).catch(fromError); }, [fromError]);
  useEffect(load, [load]);
  useSocketEvent('incident:updated', load);

  const visible = showClosed ? items : items.filter((i) => i.state !== 'CLOSED');
  return (
    <div className="split">
      <div className="split-left">
        <div className="row between">
          <h2>Incidents</h2>
          <label className="small"><input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} /> show closed</label>
        </div>
        <IncidentList items={visible} selected={selected} onSelect={onSelect} empty="No open incidents." />
      </div>
      <div className="split-right">
        {selected ? <IncidentDetail id={selected} /> : <div className="panel empty big-empty">Select an incident to review.</div>}
      </div>
    </div>
  );
}
