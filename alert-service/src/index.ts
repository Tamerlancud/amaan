/**
 * Alert service.
 * 1. DETECTION -> privacy validation -> zone threshold (Strategy) -> EVENT_ACCEPTED / EVENT_FILTERED
 * 2. INCIDENT_CREATED -> pick on-duty teacher (+ security for urgent types, + admins) -> WebSocket push -> ALERT_SENT
 * 3. No response within N seconds -> push to security + admins -> ALERT_ESCALATED
 */
import { TOPICS, URGENT_TYPES, TYPE_LABELS, validateDetectionEvent, type EventType } from '../../shared/src/index.ts';
import type { ServiceContext } from '../../api-gateway/src/context.ts';
import { ZoneThresholdPolicy } from './thresholds/zonePolicy.ts';
import { shouldAlert } from './thresholds/ThresholdStrategy.ts';
import { DutyRoster } from './dutyRoster.ts';
import { EscalationTimers } from './escalation.ts';

interface IncidentSummary {
  id: number;
  zoneId: string;
  zoneName: string;
  type: EventType;
  confidence: number;
  detectedAt: number;
}

export class AlertService {
  private policy: ZoneThresholdPolicy;
  private roster: DutyRoster;
  private escalation: EscalationTimers;

  constructor(private ctx: ServiceContext, private escalationSeconds: number) {
    this.policy = new ZoneThresholdPolicy(ctx.db);
    this.roster = new DutyRoster(ctx.db);
    this.escalation = new EscalationTimers(escalationSeconds);
  }

  start() {
    const { bus } = this.ctx;

    bus.subscribe(TOPICS.DETECTION, (raw) => {
      const v = validateDetectionEvent(raw);
      if (!v.ok) return console.warn(`[alert-service] REJECTED edge message: ${v.reason}`);
      const event = v.event;
      const strategy = this.policy.strategyFor(event.zone);
      const needed = strategy.threshold(event.type);
      if (!shouldAlert(strategy, event)) {
        console.log(`[alert-service] filtered ${event.type} @ ${event.zone}: ${event.confidence} < ${needed} (${strategy.name})`);
        bus.publish(TOPICS.EVENT_FILTERED, { event, strategy: strategy.name, threshold: needed });
        this.ctx.notifier.toRole('ADMIN', 'event:filtered', { event, strategy: strategy.name, threshold: needed });
        return;
      }
      console.log(`[alert-service] accepted ${event.type} @ ${event.zone}: ${event.confidence} >= ${needed} (${strategy.name})`);
      bus.publish(TOPICS.EVENT_ACCEPTED, event);
    });

    bus.subscribe<IncidentSummary>(TOPICS.INCIDENT_CREATED, (incident) => this.sendAlert(incident));

    // Any move out of ALERTED (opened, confirmed, dismissed) stops the escalation timer.
    bus.subscribe<{ incidentId: number; to: string }>(TOPICS.INCIDENT_STATE_CHANGED, (msg) => {
      if (msg.to !== 'ALERTED') this.escalation.cancel(msg.incidentId);
    });
  }

  private sendAlert(incident: IncidentSummary) {
    const urgent = URGENT_TYPES.includes(incident.type);
    const onDuty = this.roster.onDuty(incident.zoneId);
    const recipients: { userId: number; reason: string }[] = onDuty.map((u) => ({ userId: u.id, reason: 'ON_DUTY' }));
    if (urgent) for (const id of this.roster.usersWithRole('SECURITY')) recipients.push({ userId: id, reason: 'URGENT' });
    for (const id of this.roster.usersWithRole('ADMIN')) recipients.push({ userId: id, reason: 'ADMIN' });

    const alertedAt = Date.now();
    const payload = {
      incident,
      urgent,
      escalated: false,
      title: `${TYPE_LABELS[incident.type]} in ${incident.zoneName}`,
      onDuty: onDuty.map((u) => u.name),
      latencyMs: alertedAt - incident.detectedAt,
    };
    this.ctx.notifier.toUsers(recipients.map((r) => r.userId), 'alert:new', payload);
    console.log(`[alert-service] alert #${incident.id} -> ${onDuty.map((u) => u.name).join(', ') || 'no teacher on duty'}${urgent ? ' + security' : ''} (${payload.latencyMs} ms after detection)`);

    this.ctx.bus.publish(TOPICS.ALERT_SENT, {
      incidentId: incident.id,
      assignedUserId: onDuty[0]?.id ?? null,
      recipients,
      alertedAt,
    });

    this.escalation.start(incident.id, () => this.escalate(incident));
  }

  private escalate(incident: IncidentSummary) {
    const recipients = [
      ...this.roster.usersWithRole('SECURITY').map((id) => ({ userId: id, reason: 'ESCALATION' })),
      ...this.roster.usersWithRole('ADMIN').map((id) => ({ userId: id, reason: 'ADMIN' })),
    ];
    console.log(`[alert-service] ESCALATING #${incident.id}: no response in ${this.escalationSeconds}s`);
    this.ctx.notifier.toUsers(recipients.map((r) => r.userId), 'alert:new', {
      incident,
      urgent: true,
      escalated: true,
      title: `ESCALATED: ${TYPE_LABELS[incident.type]} in ${incident.zoneName}`,
      reason: `No response within ${this.escalationSeconds} seconds`,
      latencyMs: Date.now() - incident.detectedAt,
    });
    this.ctx.bus.publish(TOPICS.ALERT_ESCALATED, { incidentId: incident.id, assignedUserId: null, recipients, alertedAt: Date.now() });
  }
}
