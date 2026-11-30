export const TYPE_LABEL: Record<string, string> = { FIGHT: 'Fight', CROWDING: 'Crowding', PERSON_DOWN: 'Person down' };
export const TYPE_ICON: Record<string, string> = { FIGHT: '⚠', CROWDING: '👥', PERSON_DOWN: '✚' };
export const STATE_LABEL: Record<string, string> = {
  DETECTED: 'Detected', ALERTED: 'Alerted', UNDER_REVIEW: 'Under review', CONFIRMED: 'Confirmed', DISMISSED: 'Dismissed',
  REPORT_DRAFTED: 'Report drafted', APPROVED: 'Approved', PARENT_NOTIFIED: 'Parent notified', CLOSED: 'Closed',
};

export const fmtTime = (t: number | null | undefined) =>
  t ? new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
export const fmtDateTime = (t: number | null | undefined) =>
  t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export function timeAgo(t: number): string {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** Short beep for incoming alerts (Web Audio, no asset needed). */
export function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.5);
  } catch { /* audio not allowed yet */ }
}
