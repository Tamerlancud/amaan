import type { DB } from '../../api-gateway/src/db/db.ts';

/** Admin dashboard statistics, computed from incident metadata only. */
export function computeStats(db: DB) {
  const rows = db
    .prepare(`SELECT i.zone_id, z.name AS zone_name, i.type, i.detected_at, i.alerted_at, i.reviewed_at, i.outcome, i.state
              FROM incidents i JOIN zones z ON z.id = i.zone_id`)
    .all() as {
    zone_id: string; zone_name: string; type: string; detected_at: number;
    alerted_at: number | null; reviewed_at: number | null; outcome: string | null; state: string;
  }[];

  const count = <K extends string>(key: (r: (typeof rows)[number]) => K) => {
    const m = new Map<K, number>();
    for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
    return m;
  };

  const zones = db.prepare('SELECT name FROM zones ORDER BY rowid').all() as { name: string }[];
  const byZoneMap = count((r) => r.zone_name);
  const byTypeMap = count((r) => r.type);
  const byHourMap = count((r) => String(new Date(r.detected_at).getHours()));

  const responded = rows.filter((r) => r.alerted_at && r.reviewed_at);
  const avgResponseSeconds = responded.length
    ? responded.reduce((s, r) => s + (r.reviewed_at! - r.alerted_at!), 0) / responded.length / 1000
    : 0;
  const dismissed = rows.filter((r) => r.outcome === 'DISMISSED').length;

  return {
    total: rows.length,
    open: rows.filter((r) => r.state !== 'CLOSED').length,
    dismissed,
    falseAlarmRate: rows.length ? dismissed / rows.length : 0,
    avgResponseSeconds: Math.round(avgResponseSeconds * 10) / 10,
    byZone: zones.map((z) => ({ name: z.name, count: byZoneMap.get(z.name) ?? 0 })),
    byType: ['FIGHT', 'CROWDING', 'PERSON_DOWN'].map((t) => ({ name: t, count: byTypeMap.get(t) ?? 0 })),
    byHour: Array.from({ length: 11 }, (_, i) => i + 7).map((h) => ({ hour: `${String(h).padStart(2, '0')}:00`, count: byHourMap.get(String(h)) ?? 0 })),
  };
}
