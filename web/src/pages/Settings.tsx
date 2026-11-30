import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useSocketEvent } from '../socket';
import { fmtTime } from '../format';
import { useToast } from '../components/Toasts';

export default function Settings() {
  const { push, fromError } = useToast();
  const [s, setS] = useState<any>(null);
  const load = useCallback(() => { api('/admin/settings').then(setS).catch(fromError); }, [fromError]);
  useEffect(load, [load]);
  useSocketEvent('retention:run', useCallback((status: any) => setS((old: any) => (old ? { ...old, retention: status } : old)), []));

  if (!s) return <div className="panel empty">Loading…</div>;
  const save = (p: Promise<unknown>, msg: string) => p.then(() => { push('ok', msg); load(); }).catch(fromError);

  return (
    <div className="settings">
      <div className="card">
        <h3>Zones, alert thresholds and duty roster</h3>
        <p className="muted small">Threshold strategy (Strategy pattern) decides how confident a detection must be before staff are alerted. Changes apply to the next event.</p>
        <table className="table">
          <thead><tr><th>Zone</th><th>Camera</th><th>Threshold strategy</th><th>Teacher on duty</th><th>Shift</th></tr></thead>
          <tbody>
            {s.zones.map((z: any) => {
              const r = s.roster.find((x: any) => x.zoneId === z.id);
              return (
                <tr key={z.id}>
                  <td><strong>{z.name}</strong></td>
                  <td>{s.cameras.filter((c: any) => c.zoneName === z.name).map((c: any) => c.id).join(', ')}</td>
                  <td>
                    <select value={z.thresholdStrategy} onChange={(e) => save(api(`/admin/zones/${z.id}`, { method: 'PUT', body: { thresholdStrategy: e.target.value } }), `${z.name}: ${e.target.value}`)}>
                      {s.strategies.map((st: any) => <option key={st.name} value={st.name}>{st.name}</option>)}
                    </select>
                    <div className="muted small">{s.strategies.find((st: any) => st.name === z.thresholdStrategy)?.description}</div>
                  </td>
                  <td>
                    <select value={r?.userId ?? ''} onChange={(e) => save(api(`/admin/roster/${z.id}`, { method: 'PUT', body: { userId: Number(e.target.value) } }), `${z.name}: roster updated`)}>
                      {s.teachers.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </td>
                  <td>{r ? `${r.startTime}–${r.endTime}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h3>Data retention</h3>
        <p>Detection events and clip placeholders are deleted automatically after <strong>{s.retention.retentionDays} days</strong>. The job runs every {s.retention.intervalSeconds} s in this demo.</p>
        <ul className="plain">
          <li>Last run: <strong>{s.retention.lastRunAt ? fmtTime(s.retention.lastRunAt) : 'not yet'}</strong></li>
          <li>Deleted since start-up: <strong>{s.retention.totalDeleted.events}</strong> events, <strong>{s.retention.totalDeleted.clips}</strong> clips</li>
        </ul>
        <button className="btn secondary" onClick={() => save(api('/admin/retention/run', { method: 'POST' }), 'Retention job ran')}>Run retention job now</button>
      </div>
    </div>
  );
}
