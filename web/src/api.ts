/** Thin REST client. The JWT is kept in sessionStorage, so each browser window can log in as a different role. */
export class ApiError extends Error {
  constructor(public status: number, public body: any) {
    super(body?.message || body?.error || `HTTP ${status}`);
  }
}

export const getToken = () => sessionStorage.getItem('amaan.token');
export const setToken = (t: string | null) => (t ? sessionStorage.setItem('amaan.token', t) : sessionStorage.removeItem('amaan.token'));

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? 'GET',
    headers: {
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  const data = text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/** Clips need the auth header, so fetch them as a blob and return an object URL. */
export async function fetchClip(incidentId: number): Promise<string> {
  const res = await fetch(`/api/incidents/${incidentId}/clip`, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
  return URL.createObjectURL(await res.blob());
}
