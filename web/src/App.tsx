import { useEffect, useState } from 'react';
import { useAuth } from './auth';
import { connectSocket, disconnectSocket } from './socket';
import Login from './pages/Login';
import StaffView from './pages/StaffView';
import AdminApp from './pages/AdminApp';
import ParentPortal from './pages/ParentPortal';
import AlertOverlay from './components/AlertOverlay';

const ROLE_LABEL = { TEACHER: 'Teacher on duty', SECURITY: 'Security', ADMIN: 'Administrator', PARENT: 'Parent' };

export default function App() {
  const { user, logout } = useAuth();
  const [connected, setConnected] = useState(false);
  const [openIncident, setOpenIncident] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    const s = connectSocket();
    const on = () => setConnected(true);
    const off = () => setConnected(false);
    s.on('connect', on);
    s.on('disconnect', off);
    return () => { s.off('connect', on); s.off('disconnect', off); disconnectSocket(); setConnected(false); };
  }, [user]);

  if (!user) return <Login />;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">◆</span> Amaan
          <span className="brand-sub">school safety assistant</span>
        </div>
        <div className="topbar-right">
          <span className={`live ${connected ? 'on' : ''}`}>{connected ? '● Live' : '○ Connecting…'}</span>
          <span className={`role-chip role-${user.role}`}>{ROLE_LABEL[user.role]}</span>
          <span className="user-name">{user.name}</span>
          <button className="btn ghost" onClick={logout}>Log out</button>
        </div>
      </header>
      {user.role !== 'PARENT' && <AlertOverlay onOpen={setOpenIncident} />}
      <main className="content">
        {(user.role === 'TEACHER' || user.role === 'SECURITY') && <StaffView openIncident={openIncident} onOpened={() => setOpenIncident(null)} />}
        {user.role === 'ADMIN' && <AdminApp openIncident={openIncident} onOpened={() => setOpenIncident(null)} />}
        {user.role === 'PARENT' && <ParentPortal />}
      </main>
    </div>
  );
}
