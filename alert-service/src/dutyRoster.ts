import type { DB } from '../../api-gateway/src/db/db.ts';

/** Finds the staff member on duty for a zone right now (the "nearest" teacher). */
export class DutyRoster {
  constructor(private db: DB) {}

  onDuty(zoneId: string, at = new Date()): { id: number; name: string }[] {
    const hhmm = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
    return this.db
      .prepare(`SELECT u.id, u.name FROM duty_roster d JOIN users u ON u.id = d.user_id
                WHERE d.zone_id = ? AND d.start_time <= ? AND d.end_time >= ? AND u.role = 'TEACHER'`)
      .all(zoneId, hhmm, hhmm) as { id: number; name: string }[];
  }

  usersWithRole(role: string): number[] {
    return (this.db.prepare('SELECT id FROM users WHERE role = ?').all(role) as { id: number }[]).map((r) => r.id);
  }
}
