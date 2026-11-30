/**
 * Broker topics. Every message that crosses a component boundary is listed here,
 * so this file doubles as the event catalogue for the architecture report.
 */
export const TOPICS = {
  /** edge device -> alert-service: raw detection metadata (never video). */
  DETECTION: 'amaan/edge/detection',
  /** alert-service -> incident-service: detection passed the zone threshold. */
  EVENT_ACCEPTED: 'amaan/alert/event-accepted',
  /** alert-service -> (log): detection was below the zone threshold. */
  EVENT_FILTERED: 'amaan/alert/event-filtered',
  /** incident-service -> alert-service: a new incident exists (state DETECTED). */
  INCIDENT_CREATED: 'amaan/incident/created',
  /** alert-service -> incident-service: alert delivered to staff. */
  ALERT_SENT: 'amaan/alert/sent',
  /** alert-service -> incident-service: no response in time, security notified. */
  ALERT_ESCALATED: 'amaan/alert/escalated',
  /** incident-service -> everyone: lifecycle state changed. */
  INCIDENT_STATE_CHANGED: 'amaan/incident/state-changed',
  /** report-service -> incident-service: draft report was generated. */
  REPORT_DRAFTED: 'amaan/report/drafted',
  /** notification-service -> (web): parent notification created. */
  PARENT_NOTIFIED: 'amaan/notification/parent-notified',
} as const;

export type Topic = (typeof TOPICS)[keyof typeof TOPICS];
