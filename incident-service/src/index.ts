/**
 * Incident service: owns the Incident lifecycle (State pattern) and its data.
 * - Subscribes to EVENT_ACCEPTED, ALERT_SENT, ALERT_ESCALATED, REPORT_DRAFTED.
 * - Publishes INCIDENT_CREATED and INCIDENT_STATE_CHANGED.
 */
import { TOPICS, ForbiddenError, type AuthUser, type DetectionEvent, type IncidentAction } from '../../shared/src/index.ts';
import type { ServiceContext } from '../../api-gateway/src/context.ts';
import { IncidentRepository, type IncidentRow } from './repository.ts';

export interface AlertSentMessage {
  incidentId: number;
  assignedUserId: number | null;
  recipients: { userId: number; reason: string }[];
  alertedAt: number;
}

export class IncidentService {
  readonly repo: IncidentRepository;

  constructor(private ctx: ServiceContext) {
    this.repo = new IncidentRepository(ctx.db);
  }

  start() {
    const { bus } = this.ctx;

    bus.subscribe<DetectionEvent>(TOPICS.EVENT_ACCEPTED, (event) => {
      const id = this.repo.createFromEvent(event);
      console.log(`[incident-service] incident #${id} created (DETECTED) from ${event.type} @ ${event.zone}`);
      bus.publish(TOPICS.INCIDENT_CREATED, this.repo.summary(id));
    });

    bus.subscribe<AlertSentMessage>(TOPICS.ALERT_SENT, (msg) => {
      for (const r of msg.recipients) this.repo.addRecipient(msg.incidentId, r.userId, r.reason);
      this.transition(msg.incidentId, 'alert', null, { assigned_user_id: msg.assignedUserId, alerted_at: msg.alertedAt });
    });

    bus.subscribe<AlertSentMessage>(TOPICS.ALERT_ESCALATED, (msg) => {
      for (const r of msg.recipients) this.repo.addRecipient(msg.incidentId, r.userId, r.reason);
      this.repo.update(msg.incidentId, { escalated_at: msg.alertedAt });
      this.broadcast(msg.incidentId);
    });

    bus.subscribe<{ incidentId: number }>(TOPICS.REPORT_DRAFTED, (msg) => {
      this.transition(msg.incidentId, 'draftReport', null);
    });
  }

  /**
   * The single entry point for lifecycle changes. The Incident (State pattern)
   * decides whether the action is valid; invalid ones throw InvalidTransitionError (HTTP 409).
   */
  transition(id: number, action: IncidentAction, user: AuthUser | null, fields: Partial<IncidentRow> = {}) {
    const incident = this.repo.load(id);
    const { from, to } = incident.apply(action);
    this.repo.update(id, { ...fields, state: to });
    this.repo.addHistory(id, from, to, user?.id ?? null);
    console.log(`[incident-service] #${id}: ${from} --${action}--> ${to}`);
    const summary = this.broadcast(id);
    this.ctx.bus.publish(TOPICS.INCIDENT_STATE_CHANGED, { incidentId: id, from, to, action, incident: summary });
    return summary;
  }

  /** Push the latest incident summary to every recipient and all admins. */
  broadcast(id: number) {
    const summary = this.repo.summary(id);
    this.ctx.notifier.toUsers(this.repo.recipientIds(id), 'incident:updated', summary);
    this.ctx.notifier.toRole('ADMIN', 'incident:updated', summary);
    return summary;
  }

  /** "Own incidents" rule: teachers and security only see incidents they were alerted to. */
  canAccess(user: AuthUser, id: number): boolean {
    if (user.role === 'ADMIN') return true;
    if (user.role === 'TEACHER' || user.role === 'SECURITY') return this.repo.isRecipient(id, user.id);
    return false; // parents never see incidents directly
  }

  assertAccess(user: AuthUser, id: number) {
    this.repo.get(id); // 404 first
    if (!this.canAccess(user, id)) throw new ForbiddenError(`Incident ${id} is not one of your incidents`);
  }
}
