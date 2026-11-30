export const INCIDENT_STATES = [
  'DETECTED',
  'ALERTED',
  'UNDER_REVIEW',
  'CONFIRMED',
  'DISMISSED',
  'REPORT_DRAFTED',
  'APPROVED',
  'PARENT_NOTIFIED',
  'CLOSED',
] as const;
export type IncidentStateName = (typeof INCIDENT_STATES)[number];

/** Actions that drive the lifecycle. Each state class decides which ones it accepts. */
export type IncidentAction =
  | 'alert'
  | 'review'
  | 'confirm'
  | 'dismiss'
  | 'draftReport'
  | 'approve'
  | 'notifyParent'
  | 'close';
