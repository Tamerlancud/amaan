import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { ApiError } from '../api';

type Kind = 'ok' | 'error' | 'denied' | 'info';
interface Toast { id: number; kind: Kind; title: string; text?: string }

const Ctx = createContext<{ push: (kind: Kind, title: string, text?: string) => void; fromError: (e: unknown) => void }>(null!);
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((kind: Kind, title: string, text?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, title, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'denied' ? 9000 : 5000);
  }, []);
  /** Shows server errors verbatim, so a 403 from the backend is visible on screen during the demo. */
  const fromError = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 403) push('denied', '403 Forbidden: refused by the server', e.message);
    else if (e instanceof ApiError && e.status === 409) push('error', '409 Conflict: action not allowed in this state', e.message);
    else push('error', 'Something went wrong', e instanceof Error ? e.message : String(e));
  }, [push]);

  return (
    <Ctx.Provider value={{ push, fromError }}>
      {children}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            <strong>{t.kind === 'denied' ? '🔒 ' : ''}{t.title}</strong>
            {t.text && <div>{t.text}</div>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
