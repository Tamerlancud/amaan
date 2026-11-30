import type { EventType } from '../../shared/src/index.ts';
import { SUMMARY_TEMPLATES, TYPE_TITLES } from './templates.ts';

export interface DraftInput {
  incidentId: number;
  type: EventType;
  zoneName: string;
  cameraId: string;
  confidence: number;
  detectedAt: number;
  alertedAt: number | null;
  reviewedAt: number | null;
  resolvedAt: number | null;
  responderName: string;
  teacherNotes: string;
}

const fmt = (t: number | null) => (t ? new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'medium' }) : 'n/a');

/** Builds the first draft of an incident report from event metadata + the teacher's notes. */
export function draftReport(d: DraftInput): string {
  const response = d.alertedAt && d.reviewedAt ? `${Math.max(1, Math.round((d.reviewedAt - d.alertedAt) / 1000))} s` : 'n/a';
  return [
    `INCIDENT REPORT #${d.incidentId}: ${TYPE_TITLES[d.type]}`,
    ``,
    `Location:     ${d.zoneName} (camera ${d.cameraId})`,
    `Detected:     ${fmt(d.detectedAt)} (system confidence ${Math.round(d.confidence * 100)}%)`,
    `Alert sent:   ${fmt(d.alertedAt)}`,
    `Responded:    ${fmt(d.reviewedAt)} (response time ${response})`,
    `Confirmed by: ${d.responderName} at ${fmt(d.resolvedAt)}`,
    ``,
    `SUMMARY`,
    SUMMARY_TEMPLATES[d.type](d.zoneName),
    ``,
    `STAFF OBSERVATIONS`,
    d.teacherNotes.trim() || '[Describe what you saw and did.]',
    ``,
    `ACTIONS TAKEN`,
    `[e.g. students separated, first aid given, parents to be contacted]`,
    ``,
    `STUDENTS INVOLVED`,
    `To be identified by school staff. Amaan does not identify people automatically.`,
    ``,
    `PRIVACY NOTE`,
    `No video was uploaded. This report is based on event metadata and staff observations only.`,
  ].join('\n');
}
