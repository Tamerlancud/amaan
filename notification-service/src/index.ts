/**
 * Notification service: builds and stores TEXT-ONLY messages for parents.
 * Rules: only APPROVED incidents, only students an admin tagged manually,
 * one message per child that names only that child, never a clip or image.
 */
import { ConflictError, TOPICS, TYPE_LABELS, type AuthUser, type EventType } from '../../shared/src/index.ts';
import type { ServiceContext } from '../../api-gateway/src/context.ts';
import type { IncidentService } from '../../incident-service/src/index.ts';

export interface Draft {
  studentId: number;
  studentName: string;
  parentUserId: number;
  parentName: string;
  message: string;
}

export class NotificationService {
  constructor(private ctx: ServiceContext, private incidents: IncidentService) {}

  /** Default messages, one per tagged student with a linked parent account. */
  preview(incidentId: number): Draft[] {
    const row = this.incidents.repo.get(incidentId);
    const s = this.incidents.repo.summary(incidentId);
    const links = this.ctx.db
      .prepare(`SELECT st.id AS studentId, st.name AS studentName, u.id AS parentUserId, u.name AS parentName
                FROM incident_students i JOIN students st ON st.id = i.student_id
                JOIN parent_students ps ON ps.student_id = st.id JOIN users u ON u.id = ps.parent_user_id
                WHERE i.incident_id = ?`)
      .all(incidentId) as Omit<Draft, 'message'>[];
    const when = new Date(row.detected_at).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' });
    return links.map((l) => ({
      ...l,
      message:
        `Dear ${l.parentName},\n\n` +
        `On ${when}, ${l.studentName} was involved in an incident at school (${TYPE_LABELS[row.type as EventType].toLowerCase()}, ${s.zoneName}). ` +
        `A member of staff responded immediately and the situation was handled. The incident has been reviewed and approved by the school administration.\n\n` +
        `Please contact the school office if you would like to discuss it.\n\nSchool Administration`,
    }));
  }

  send(incidentId: number, admin: AuthUser, customMessage?: string) {
    const drafts = this.preview(incidentId);
    if (!drafts.length) throw new ConflictError('Tag at least one student who has a linked parent before notifying');
    // State pattern guard: throws 409 unless the incident is APPROVED.
    this.incidents.transition(incidentId, 'notifyParent', admin);
    const insert = this.ctx.db.prepare(
      'INSERT INTO notifications (incident_id, student_id, parent_user_id, message, sent_by, sent_at) VALUES (?, ?, ?, ?, ?, ?)',
    );
    for (const d of drafts) {
      const message = drafts.length === 1 && customMessage?.trim() ? customMessage.trim() : d.message;
      insert.run(incidentId, d.studentId, d.parentUserId, message, admin.id, Date.now());
      this.ctx.audit.record(admin, 'NOTIFY_PARENT', `incident #${incidentId}`, `parent: ${d.parentName} (student: ${d.studentName})`);
      this.ctx.notifier.toUsers([d.parentUserId], 'notification:new', { studentName: d.studentName });
    }
    this.ctx.bus.publish(TOPICS.PARENT_NOTIFIED, { incidentId, count: drafts.length });
    return { sent: drafts.length };
  }

  /** Parent portal: own children only, text only, no incident internals. */
  forParent(parentUserId: number) {
    return this.ctx.db
      .prepare(`SELECT n.id, n.message, n.sent_at AS sentAt, n.read_at AS readAt, st.name AS studentName, st.grade
                FROM notifications n JOIN students st ON st.id = n.student_id
                JOIN incidents i ON i.id = n.incident_id
                WHERE n.parent_user_id = ?
                  AND n.student_id IN (SELECT student_id FROM parent_students WHERE parent_user_id = ?)
                  AND i.state IN ('PARENT_NOTIFIED', 'CLOSED')
                ORDER BY n.sent_at DESC`)
      .all(parentUserId, parentUserId);
  }

  children(parentUserId: number) {
    return this.ctx.db
      .prepare('SELECT s.id, s.name, s.grade FROM parent_students p JOIN students s ON s.id = p.student_id WHERE p.parent_user_id = ?')
      .all(parentUserId);
  }

  markRead(parentUserId: number, notificationId: number) {
    this.ctx.db.prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND parent_user_id = ? AND read_at IS NULL').run(Date.now(), notificationId, parentUserId);
  }
}
