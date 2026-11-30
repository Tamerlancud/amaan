/**
 * Seed data: 4 zones, 4 cameras, duty roster, one demo user per role
 * (plus a second teacher so routing by zone is visible), 2 students, 1 parent,
 * and a few days of historical incidents so the dashboard has something to show.
 */
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { DB } from './db.ts';
import { config } from '../config.ts';

const DAY = 86_400_000;

export function seedIfEmpty(db: DB): void {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number };
  if (n > 0) return;
  console.log('[seed] empty database - inserting demo data');
  const hash = bcrypt.hashSync('demo123', 8);

  db.transaction(() => {
    const user = db.prepare('INSERT INTO users (id, username, password_hash, name, role) VALUES (?, ?, ?, ?, ?)');
    user.run(1, 'teacher', hash, 'Ms. Aigerim Bekova', 'TEACHER');
    user.run(2, 'teacher2', hash, 'Mr. Nurlan Seitov', 'TEACHER');
    user.run(3, 'security', hash, 'Security Desk (Arman)', 'SECURITY');
    user.run(4, 'admin', hash, 'Dr. Saule Admin', 'ADMIN');
    user.run(5, 'parent', hash, 'Mrs. Gulnara Karimova', 'PARENT');

    const zone = db.prepare('INSERT INTO zones (id, name, threshold_strategy) VALUES (?, ?, ?)');
    zone.run('canteen', 'Canteen', 'STRICT'); // busy: crowding is normal, so be strict
    zone.run('corridor', 'Main Corridor', 'STANDARD');
    zone.run('yard', 'Yard', 'STANDARD');
    zone.run('gate', 'Gate', 'SENSITIVE'); // low traffic, safety critical

    const cam = db.prepare('INSERT INTO cameras (id, zone_id, label) VALUES (?, ?, ?)');
    cam.run('CAM-01', 'canteen', 'Canteen - north wall');
    cam.run('CAM-02', 'corridor', 'Main Corridor - stairs');
    cam.run('CAM-03', 'yard', 'Yard - basketball court');
    cam.run('CAM-04', 'gate', 'Main Gate - entrance');

    // Full-day shifts so the demo works whenever you run it.
    const roster = db.prepare('INSERT INTO duty_roster (user_id, zone_id, start_time, end_time) VALUES (?, ?, ?, ?)');
    roster.run(1, 'canteen', '00:00', '23:59');
    roster.run(1, 'corridor', '00:00', '23:59');
    roster.run(2, 'yard', '00:00', '23:59');
    roster.run(2, 'gate', '00:00', '23:59');

    const student = db.prepare('INSERT INTO students (id, name, grade) VALUES (?, ?, ?)');
    student.run(1, 'Daniyar Karimov', '7B');
    student.run(2, 'Madina Seitkali', '8A');
    db.prepare('INSERT INTO parent_students (parent_user_id, student_id) VALUES (5, 1)').run();

    seedHistory(db);
  })();
}

/** ~30 closed incidents over the last 6 days + 3 stale events to show the retention job. */
function seedHistory(db: DB): void {
  const zones = ['canteen', 'corridor', 'yard', 'gate'];
  const cams: Record<string, string> = { canteen: 'CAM-01', corridor: 'CAM-02', yard: 'CAM-03', gate: 'CAM-04' };
  const types = ['FIGHT', 'CROWDING', 'PERSON_DOWN'];
  const hours = [8, 9, 10, 10, 11, 12, 12, 12, 13, 13, 14, 15, 16]; // school-day weighted
  const now = Date.now();
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

  const ev = db.prepare('INSERT INTO events (id, camera_id, zone_id, type, confidence, detected_at, received_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const inc = db.prepare(`INSERT INTO incidents
    (event_id, zone_id, camera_id, type, confidence, state, assigned_user_id, detected_at, alerted_at, reviewed_at, resolved_at, resolved_by, outcome, closed_at, teacher_notes)
    VALUES (?, ?, ?, ?, ?, 'CLOSED', ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const hist = db.prepare('INSERT INTO incident_history (incident_id, from_state, to_state, user_id, at) VALUES (?, ?, ?, ?, ?)');
  const clip = db.prepare('INSERT INTO clips (incident_id, created_at, expires_at) VALUES (?, ?, ?)');

  for (let i = 0; i < 30; i++) {
    const zone = pick(zones);
    const type = zone === 'canteen' && rnd() < 0.5 ? 'CROWDING' : pick(types);
    const day = 1 + Math.floor(rnd() * 6);
    const d = new Date(now - day * DAY);
    d.setHours(pick(hours), Math.floor(rnd() * 60), Math.floor(rnd() * 60), 0);
    const t = d.getTime();
    const responder = zone === 'canteen' || zone === 'corridor' ? 1 : 2;
    const response = Math.round((8 + rnd() * 50) * 1000);
    const dismissed = rnd() < 0.27;
    const id = randomUUID();
    ev.run(id, cams[zone], zone, type, 0.7 + rnd() * 0.29, t, t + 300);
    const r = inc.run(id, zone, cams[zone], type, 0.7 + rnd() * 0.29, responder, t, t + 900, t + response, t + response + 30_000, responder, dismissed ? 'DISMISSED' : 'CONFIRMED', t + 3_600_000,
      dismissed ? 'False alarm - students were playing.' : 'Attended and resolved on site.');
    const incId = Number(r.lastInsertRowid);
    db.prepare("INSERT INTO incident_recipients (incident_id, user_id, reason) VALUES (?, ?, 'ON_DUTY'), (?, 4, 'ADMIN')").run(incId, responder, incId);
    hist.run(incId, 'DETECTED', 'ALERTED', null, t + 900);
    hist.run(incId, dismissed ? 'UNDER_REVIEW' : 'APPROVED', 'CLOSED', 4, t + 3_600_000);
    clip.run(incId, t, t + config.retentionDays * DAY);
  }

  // Stale data older than the retention period: the retention job deletes the events and clips
  // on its first run (the incident records themselves are kept, without event or clip).
  for (let i = 0; i < 3; i++) {
    const t = now - (config.retentionDays + 1 + i) * DAY + 11 * 3_600_000;
    const id = randomUUID();
    ev.run(id, 'CAM-03', 'yard', 'CROWDING', 0.75, t, t + 300);
    const r = inc.run(id, 'yard', 'CAM-03', 'CROWDING', 0.75, 2, t, t + 900, t + 20_000, t + 60_000, 2, 'DISMISSED', t + 3_600_000, 'False alarm - assembly line-up.');
    const incId = Number(r.lastInsertRowid);
    db.prepare("INSERT INTO incident_recipients (incident_id, user_id, reason) VALUES (?, 2, 'ON_DUTY'), (?, 4, 'ADMIN')").run(incId, incId);
    clip.run(incId, t, t + config.retentionDays * DAY);
  }
}
