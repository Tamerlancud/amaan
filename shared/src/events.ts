/**
 * The ONLY payload an edge device may send. It is metadata: no frames,
 * no images, no video, no biometric data. The validator rejects anything else.
 */
export const EVENT_TYPES = ['FIGHT', 'CROWDING', 'PERSON_DOWN'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Types that are also routed to security staff immediately. */
export const URGENT_TYPES: readonly EventType[] = ['FIGHT', 'PERSON_DOWN'];

export interface DetectionEvent {
  eventId: string;
  cameraId: string;
  zone: string; // zone id, e.g. "canteen"
  type: EventType;
  confidence: number; // 0..1
  timestamp: string; // ISO 8601, time of detection on the edge device
}

const ALLOWED_FIELDS = new Set(['eventId', 'cameraId', 'zone', 'type', 'confidence', 'timestamp']);

/** Privacy guard: accept only the whitelisted metadata fields. */
export function validateDetectionEvent(raw: unknown): { ok: true; event: DetectionEvent } | { ok: false; reason: string } {
  if (typeof raw !== 'object' || raw === null) return { ok: false, reason: 'payload is not an object' };
  const o = raw as Record<string, unknown>;
  const extra = Object.keys(o).filter((k) => !ALLOWED_FIELDS.has(k));
  if (extra.length) return { ok: false, reason: `rejected non-metadata fields: ${extra.join(', ')}` };
  if (typeof o.eventId !== 'string' || typeof o.cameraId !== 'string' || typeof o.zone !== 'string')
    return { ok: false, reason: 'missing eventId / cameraId / zone' };
  if (!EVENT_TYPES.includes(o.type as EventType)) return { ok: false, reason: `unknown type ${String(o.type)}` };
  if (typeof o.confidence !== 'number' || o.confidence < 0 || o.confidence > 1)
    return { ok: false, reason: 'confidence must be a number 0..1' };
  if (typeof o.timestamp !== 'string' || Number.isNaN(Date.parse(o.timestamp)))
    return { ok: false, reason: 'timestamp must be ISO 8601' };
  return { ok: true, event: o as unknown as DetectionEvent };
}

export const TYPE_LABELS: Record<EventType, string> = {
  FIGHT: 'Fight',
  CROWDING: 'Crowding',
  PERSON_DOWN: 'Person down',
};
