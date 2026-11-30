import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useSocketEvent } from '../socket';
import { SimpleBarChart } from '../components/Charts';
import { TYPE_LABEL, fmtTime } from '../format';
import IncidentList, { type IncidentSummary } from '../components/IncidentList';
import { useToast } from '../components/Toasts';

interface Stats {
  total: number; open: number; dismissed: number; falseAlarmRate: number; avgResponseSeconds: number;
  byZone: { name: string; count: number }[]; byType: { name: string; count: number }[]; byHour: { hour: string; count: number }[];
}
interface Activity { at: number; text: string; kind: 'filtered' | 'alert' }

export default function AdminDashboard({ onOpen }: { onOpen: (id: number) => void }) {
  const { fromError } = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [open, setOpen] = useState<IncidentSummary[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);

  const load = useCallback(() => {
    api<Stats>('/stats').then(setStats).catch(fromError);
    api<IncidentSummary[]>('/incidents?open=1').then(setOpen).catch(() => {});
  }, [fromError]);
  useEffect(load, [load]);
  useSocketEvent('incident:updated', load);

  const add = (a: Activity) => setActivity((l) => [a, ...l].slice(0, 8));
  useSocketEvent<any>('event:filtered', useCallback((m) => add({
    at: Date.now(), kind: 'filtered',
    text: `Filtered ${TYPE_LABEL[m.event.type]} in ${m.event.zone}: confidence ${m.event.confidence.toFixed(2)} below ${m.threshold} (${m.strategy} strategy)`,
  }), []));
  useSocketEvent<any>('alert:new', useCallback((m) => add({ at: Date.now(), kind: 'alert', text: `${m.title}: alert delivered in ${(m.latencyMs / 1000).toFixed(1)} s` }), []));

  if (!stats) return <div className="panel empty">Loading dashboard…</div>;
  return (
    <div className="dashboard">
      <div className="kpis">
        <Kpi label="Total incidents" value={String(stats.total)} />
        <Kpi label="Open now" value={String(stats.open)} accent={stats.open > 0} />
        <Kpi label="Average response time" value={`${stats.avgResponseSeconds} s`} sub="alert → staff responding" />
        <Kpi label="False-alarm rate" value={`${Math.round(stats.falseAlarmRate * 100)}%`} sub={`${stats.dismissed} dismissed / ${stats.total} total`} />
      </div>
      <div className="charts">
        <div className="card"><h3>Incidents by zone</h3><SimpleBarChart data={stats.byZone} x="name" /></div>
        <div className="card"><h3>Incidents by type</h3><SimpleBarChart data={stats.byType.map((t) => ({ ...t, name: TYPE_LABEL[t.name] }))} x="name" /></div>
        <div className="card wide"><h3>Incidents by time of day</h3><SimpleBarChart data={stats.byHour} x="hour" height={220} /></div>
      </div>
      <div className="charts">
        <div className="card">
          <h3>Open incidents</h3>
          <IncidentList items={open} selected={null} onSelect={onOpen} empty="Nothing open." />
        </div>
        <div className="card">
          <h3>Live activity</h3>
          {activity.length === 0 ? <p className="muted">Events will appear here as the edge simulator sends them.</p> : (
            <ul className="activity">
              {activity.map((a, i) => <li key={i} className={a.kind}><span className="t">{fmtTime(a.at)}</span> {a.text}</li>)}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={`kpi card ${accent ? 'accent' : ''}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {sub && <div className="muted small">{sub}</div>}
    </div>
  );
}
