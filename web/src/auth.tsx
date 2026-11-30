import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getToken, setToken } from './api';

export type Role = 'TEACHER' | 'SECURITY' | 'ADMIN' | 'PARENT';
export interface User { id: number; username: string; name: string; role: Role }

interface AuthState {
  user: User | null;
  permissions: string[];
  can: (p: string) => boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthState>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) return setReady(true);
    api('/auth/me')
      .then((r) => { setUser(r.user); setPermissions(r.permissions); })
      .catch(() => setToken(null))
      .finally(() => setReady(true));
  }, []);

  const login = async (username: string, password: string) => {
    const r = await api('/auth/login', { method: 'POST', body: { username, password } });
    setToken(r.token);
    setUser(r.user);
    setPermissions(r.permissions);
  };
  const logout = () => { setToken(null); setUser(null); setPermissions([]); };

  if (!ready) return null;
  return <Ctx.Provider value={{ user, permissions, can: (p) => permissions.includes(p), login, logout }}>{children}</Ctx.Provider>;
}
