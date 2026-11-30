/**
 * The "event clip" is a blurred placeholder image generated on request.
 * No video or real image of anyone is ever stored or transmitted.
 */
export function blurredPlaceholderSvg(opts: { cameraId: string; zoneName: string; type: string; detectedAt: number }): string {
  const t = new Date(opts.detectedAt).toLocaleString('en-GB');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <filter id="b"><feGaussianBlur stdDeviation="18"/></filter>
    <linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#64748b"/><stop offset="1" stop-color="#1e293b"/></linearGradient>
  </defs>
  <rect width="640" height="360" fill="url(#g)"/>
  <g filter="url(#b)" opacity="0.85">
    <rect x="40" y="220" width="560" height="140" fill="#475569"/>
    <ellipse cx="250" cy="170" rx="38" ry="80" fill="#cbd5e1"/>
    <ellipse cx="330" cy="180" rx="40" ry="78" fill="#94a3b8"/>
    <ellipse cx="420" cy="190" rx="34" ry="70" fill="#e2e8f0"/>
    <rect x="80" y="40" width="120" height="90" fill="#334155"/>
  </g>
  <rect x="0" y="0" width="640" height="44" fill="#0f172acc"/>
  <text x="16" y="29" font-family="sans-serif" font-size="18" fill="#f8fafc">● ${opts.cameraId} · ${opts.zoneName} · ${t}</text>
  <rect x="140" y="150" width="360" height="64" rx="10" fill="#0f172add"/>
  <text x="320" y="178" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="#f8fafc">BLURRED PLACEHOLDER</text>
  <text x="320" y="202" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#cbd5e1">No video stored · faces never processed · ${opts.type}</text>
</svg>`;
}
