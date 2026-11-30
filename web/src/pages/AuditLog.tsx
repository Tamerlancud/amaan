import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { fmtDateTime } from '../format';
import { useToast } from '../components/Toasts';

const ACTIONS = ['', 'ACCESS_DENIED', 'LOGIN', 'VIEW_INCIDENT', 'VIEW_CLIP', 'CONFIRM_INCIDENT', 'DISMISS_INCIDENT', 'SUBMIT_REPORT',
  'APPROVE_REPORT', 'TAG_STUDENT', 'NOTIFY_PARENT', 'VIEW_NOTIFICATIONS', 'MANAGE_SETTINGS', 'RETENTION_DELETE'];

export default function AuditLog() {
  const { fromError } = useToast();
  const [rows, setRows] = useState<any[]>([]);
  const [action, setAction] = useState('');
  const load = useCallback(() => { api(`/audit${action ? `?action=${action}` : ''}`).then(setRows).catch(fromError); }, [action, fromError]);
  useEffect(load, [load]);

  return (
    <div className="card">
      <div className="row between">
        <h3>Audit log <span className="muted small">(every sensitive action, newest first)</span></h3>
        <div className="row gap">
          <select value={action} onChange={(e) => setAction(e.target.value)}>
            {ACTIONS.map((a) => <option key={a} value={a}>{a || 'All actions'}</option>)}
          </select>
          <button className="btn secondary" onClick={load}>Refresh</button>
        </div>
      </div>
      <table className="table audit">
        <thead><tr><th>Time</th><th>User</th><th>Role</th><th>Action</th><th>Target</th><th>Detail</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={`a-${r.action}`}>
              <td>{fmtDateTime(r.at)}</td><td>{r.username}</td><td>{r.role}</td>
              <td><span className="action">{r.action}</span></td><td>{r.target ?? ''}</td><td className="muted">{r.detail ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
