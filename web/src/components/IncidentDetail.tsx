import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useSocketEvent } from '../socket';
import { fmtDateTime, fmtTime, STATE_LABEL } from '../format';
import { StateBadge, TypeChip } from './Badges';
import LifecycleStepper from './LifecycleStepper';
import ClipViewer from './ClipViewer';
import { useToast } from './Toasts';

interface Detail {
  id: number; zoneName: string; cameraId: string; type: string; confidence: number; state: string; allowedActions: string[];
  assignedUserId: number | null; assignedName: string | null; detectedAt: number; alertedAt: number | null; reviewedAt: number | null;
  escalatedAt: number | null; outcome: string | null; teacherNotes: string;
  history: { fromState: string | null; toState: string; at: number; userName: string | null }[];
  recipients: { id: number; name: string; role: string; reason: string }[];
  students: { id: number; name: string; grade: string }[];
  report: null | { body: string; authorName: string | null; updatedAt: number; submittedAt: number | null; approvedAt: number | null; approvedByName: string | null };
  clipAvailable: boolean; clipExpiresAt: number | null;
}

const REASON: Record<string, string> = { ON_DUTY: 'on duty for zone', URGENT: 'urgent type', ESCALATION: 'escalation', ADMIN: 'admin' };

export default function IncidentDetail({ id }: { id: number }) {
  const { user, can } = useAuth();
  const { push, fromError } = useToast();
  const [d, setD] = useState<Detail | null>(null);
  const [notes, setNotes] = useState('');
  const [reportText, setReportText] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Detail>(`/incidents/${id}`).then(setD).catch((e) => { setD(null); fromError(e); });
  }, [id, fromError]);

  useEffect(() => { setDirty(false); setNotes(''); load(); }, [id, load]);
  useEffect(() => { if (d?.report && !dirty) setReportText(d.report.body); }, [d?.report?.body, d?.report?.updatedAt]); // eslint-disable-line
  useSocketEvent<{ id: number }>('incident:updated', useCallback((inc) => { if (inc.id === id) load(); }, [id, load]));

  if (!d) return <div className="panel empty">Loading incident…</div>;

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) push('ok', ok); load(); } catch (e) { fromError(e); } finally { setBusy(false); }
  };
  const isAdmin = user?.role === 'ADMIN';
  const ownIncident = d.assignedUserId === user?.id;
  const canEditReport = can('EDIT_REPORT') && (isAdmin || ownIncident) && d.state === 'REPORT_DRAFTED';
  const responding = d.state === 'ALERTED' || d.state === 'UNDER_REVIEW';

  return (
    <div className="panel detail">
      <div className="detail-head">
        <div>
          <div className="detail-title"><TypeChip type={d.type} big /> <span>#{d.id} · {d.zoneName}</span></div>
          <div className="muted">
            Camera {d.cameraId} · detected {fmtDateTime(d.detectedAt)} · {Math.round(d.confidence * 100)}% confidence
            {d.assignedName ? ` · on duty: ${d.assignedName}` : ''}
            {d.escalatedAt ? <span className="escalated"> · escalated at {fmtTime(d.escalatedAt)}</span> : null}
          </div>
        </div>
        <StateBadge state={d.state} />
      </div>

      <LifecycleStepper state={d.state} outcome={d.outcome} />

      <div className="detail-grid">
        <div className="detail-main">
          {/* ---------- Use case 1: respond ---------- */}
          {responding && can('CONFIRM_INCIDENT') && (
            <section className="card emphasis">
              <h3>Respond to the alert</h3>
              {d.state === 'ALERTED' && (
                <button className="btn primary big" disabled={busy} onClick={() => run(() => api(`/incidents/${id}/review`, { method: 'POST' }), 'Marked as responding: escalation timer stopped')}>
                  I'm responding
                </button>
              )}
              <label className="field">
                <span>What did you see? (goes into the report)</span>
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Two students pushing each other near the queue; separated them." />
              </label>
              <div className="row gap">
                <button className="btn danger big" disabled={busy} onClick={() => run(() => api(`/incidents/${id}/confirm`, { method: 'POST', body: { notes } }), 'Incident confirmed: report draft is being generated')}>
                  ✓ Confirm incident
                </button>
                <button className="btn secondary big" disabled={busy} onClick={() => run(() => api(`/incidents/${id}/dismiss`, { method: 'POST', body: { notes } }), 'Dismissed as a false alarm')}>
                  ✕ Dismiss (false alarm)
                </button>
              </div>
            </section>
          )}

          {d.state === 'CONFIRMED' && <section className="card"><h3>Report</h3><p className="muted">Drafting report from the event metadata and your notes…</p></section>}

          {d.report && (
            <section className="card">
              <div className="row between">
                <h3>Incident report</h3>
                <span className="muted small">
                  {d.report.approvedAt ? `Approved by ${d.report.approvedByName} · ${fmtDateTime(d.report.approvedAt)}`
                    : d.report.submittedAt ? `Submitted ${fmtDateTime(d.report.submittedAt)} · waiting for admin approval`
                    : 'Draft generated by Amaan: please review and submit'}
                </span>
              </div>
              {canEditReport ? (
                <>
                  <textarea className="report-editor" rows={16} value={reportText} onChange={(e) => { setReportText(e.target.value); setDirty(true); }} />
                  <div className="row gap">
                    <button className="btn secondary" disabled={busy} onClick={() => run(async () => { await api(`/reports/${id}`, { method: 'PUT', body: { body: reportText, submit: false } }); setDirty(false); }, 'Draft saved')}>Save draft</button>
                    {!d.report.submittedAt && (
                      <button className="btn primary" disabled={busy} onClick={() => run(async () => { await api(`/reports/${id}`, { method: 'PUT', body: { body: reportText, submit: true } }); setDirty(false); }, 'Report submitted to the administrator')}>Submit report</button>
                    )}
                  </div>
                </>
              ) : (
                <pre className="report-view">{d.report.body}</pre>
              )}

              {/* Privilege check for the demo: the button is deliberately shown; the BACKEND refuses it. */}
              {!isAdmin && d.state === 'REPORT_DRAFTED' && (
                <div className="privilege-test">
                  <button className="btn outline-danger" onClick={() => run(() => api(`/incidents/${id}/approve`, { method: 'POST' }))}>Approve report</button>
                  <span className="muted small">Admin-only action. Shown on purpose: the server enforces RBAC and will answer 403.</span>
                </div>
              )}
            </section>
          )}

          {/* ---------- Use case 2: admin review ---------- */}
          {isAdmin && <AdminActions d={d} busy={busy} run={run} />}
        </div>

        <aside className="detail-side">
          {can('VIEW_CLIP') && (
            <section className="card">
              <h3>Event clip</h3>
              <ClipViewer incidentId={d.id} available={d.clipAvailable} expiresAt={d.clipExpiresAt} />
            </section>
          )}
          <section className="card">
            <h3>Who was alerted</h3>
            <ul className="plain">
              {d.recipients.map((r) => <li key={r.id}>{r.name} <span className="muted small">({REASON[r.reason] ?? r.reason})</span></li>)}
            </ul>
          </section>
          <section className="card">
            <h3>Timeline</h3>
            <ul className="timeline">
              {d.history.map((h, i) => (
                <li key={i}>
                  <span className="t">{fmtTime(h.at)}</span> {STATE_LABEL[h.toState]}
                  {h.userName ? <span className="muted"> · {h.userName}</span> : <span className="muted"> · system</span>}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

function AdminActions({ d, busy, run }: { d: Detail; busy: boolean; run: (fn: () => Promise<unknown>, ok?: string) => Promise<void> }) {
  const [students, setStudents] = useState<{ id: number; name: string; grade: string }[]>([]);
  const [pick, setPick] = useState('');
  const [preview, setPreview] = useState<{ studentName: string; parentName: string; message: string }[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => { api('/students').then(setStudents).catch(() => {}); }, []);
  useEffect(() => {
    if (d.state !== 'APPROVED') return setPreview([]);
    api(`/incidents/${d.id}/notification-preview`).then((p) => { setPreview(p); setMessage(p[0]?.message ?? ''); }).catch(() => {});
  }, [d.id, d.state, d.students.length]);

  const canTag = ['CONFIRMED', 'REPORT_DRAFTED', 'APPROVED'].includes(d.state);
  const untagged = students.filter((s) => !d.students.some((x) => x.id === s.id));

  return (
    <section className="card admin-actions">
      <h3>Administrator review</h3>

      {d.state === 'REPORT_DRAFTED' && (
        <div className="step-block">
          <div className="step-title">1. Approve the report</div>
          <button className="btn primary big" disabled={busy || !d.report?.submittedAt}
            onClick={() => run(() => api(`/incidents/${d.id}/approve`, { method: 'POST' }), 'Report approved')}>✓ Approve report</button>
          {!d.report?.submittedAt && <span className="muted small"> Waiting for the teacher to submit.</span>}
        </div>
      )}

      <div className="step-block">
        <div className="step-title">2. Students involved <span className="muted small">(tagged manually: no face recognition)</span></div>
        <div className="row gap wrap">
          {d.students.map((s) => (
            <span key={s.id} className="student-tag">
              {s.name} ({s.grade})
              {canTag && <button className="x" title="Remove" onClick={() => run(() => api(`/incidents/${d.id}/students/${s.id}`, { method: 'DELETE' }))}>×</button>}
            </span>
          ))}
          {!d.students.length && <span className="muted">None tagged yet.</span>}
        </div>
        {canTag && untagged.length > 0 && (
          <div className="row gap" style={{ marginTop: 8 }}>
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">Select student…</option>
              {untagged.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.grade})</option>)}
            </select>
            <button className="btn secondary" disabled={!pick || busy}
              onClick={() => run(() => api(`/incidents/${d.id}/students`, { method: 'POST', body: { studentId: Number(pick) } }).then(() => setPick('')), 'Student tagged')}>Tag student</button>
          </div>
        )}
      </div>

      {d.state === 'APPROVED' && (
        <div className="step-block">
          <div className="step-title">3. Notify parent <span className="muted small">(text only, never video or images)</span></div>
          {preview.length === 0 ? (
            <p className="muted">Tag a student with a linked parent account to prepare the message.</p>
          ) : (
            <>
              <div className="muted small">To: {preview.map((p) => `${p.parentName} (parent of ${p.studentName})`).join(', ')}</div>
              {preview.length === 1 ? (
                <textarea rows={7} value={message} onChange={(e) => setMessage(e.target.value)} />
              ) : (
                preview.map((p, i) => <pre key={i} className="report-view">{p.message}</pre>)
              )}
              <button className="btn primary big" disabled={busy}
                onClick={() => run(() => api(`/incidents/${d.id}/notify`, { method: 'POST', body: { message } }), 'Parent notified')}>✉ Send notification</button>
            </>
          )}
        </div>
      )}

      {d.allowedActions.includes('close') && (
        <div className="step-block">
          <button className="btn secondary" disabled={busy} onClick={() => run(() => api(`/incidents/${d.id}/close`, { method: 'POST' }), 'Incident closed')}>Close incident</button>
        </div>
      )}
    </section>
  );
}
