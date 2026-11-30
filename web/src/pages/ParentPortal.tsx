import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useSocketEvent } from '../socket';
import { fmtDateTime } from '../format';
import { useToast } from '../components/Toasts';

interface Data {
  children: { id: number; name: string; grade: string }[];
  notifications: { id: number; message: string; sentAt: number; readAt: number | null; studentName: string; grade: string }[];
}

/** Parent portal: text-only messages about the parent's own children. No incident details, no clips. */
export default function ParentPortal() {
  const { push, fromError } = useToast();
  const [data, setData] = useState<Data | null>(null);
  const load = useCallback(() => { api<Data>('/parent/notifications').then(setData).catch(fromError); }, [fromError]);
  useEffect(load, [load]);
  useSocketEvent<{ studentName: string }>('notification:new', useCallback((m) => { push('info', 'New message from school', `About ${m.studentName}`); load(); }, [push, load]));

  if (!data) return <div className="panel empty">Loading…</div>;
  return (
    <div className="parent">
      <div className="card">
        <h2>Messages from school</h2>
        <div className="row gap wrap">
          <span className="muted">Your children:</span>
          {data.children.map((c) => <span key={c.id} className="student-tag">{c.name} ({c.grade})</span>)}
        </div>
        <div className="privacy-note">🔒 Amaan never shares video or images with parents. You only receive text messages about incidents involving your own child that the school has confirmed and approved.</div>
      </div>
      {data.notifications.length === 0 ? (
        <div className="card empty">No messages. 🎉</div>
      ) : (
        data.notifications.map((n) => (
          <div key={n.id} className={`card message ${n.readAt ? '' : 'unread'}`}
            onClick={() => !n.readAt && api(`/parent/notifications/${n.id}/read`, { method: 'POST' }).then(load)}>
            <div className="row between">
              <strong>About {n.studentName} ({n.grade})</strong>
              <span className="muted small">{fmtDateTime(n.sentAt)}{n.readAt ? '' : ' · new'}</span>
            </div>
            <p className="message-text">{n.message}</p>
          </div>
        ))
      )}
    </div>
  );
}
