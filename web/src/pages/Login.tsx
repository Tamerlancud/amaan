import { useState } from 'react';
import { useAuth } from '../auth';

const DEMO = [
  { username: 'teacher', label: 'Teacher on duty', hint: 'Canteen + Main Corridor' },
  { username: 'security', label: 'Security', hint: 'Urgent alerts only' },
  { username: 'admin', label: 'Administrator', hint: 'Dashboard, approval, audit' },
  { username: 'parent', label: 'Parent', hint: 'Text-only messages' },
];

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('demo123');
  const [error, setError] = useState('');

  const submit = async (u = username, p = password) => {
    setError('');
    try { await login(u, p); } catch (e) { setError(e instanceof Error ? e.message : 'Login failed'); }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand"><span className="logo">◆</span> Amaan</div>
        <p className="muted">Privacy-first school safety assistant. Cameras send event metadata only: no video, no face recognition.</p>
        <div className="demo-users">
          {DEMO.map((d) => (
            <button key={d.username} className="demo-user" onClick={() => submit(d.username, 'demo123')}>
              <strong>{d.label}</strong>
              <span className="muted small">{d.username} · {d.hint}</span>
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="login-form">
          <input placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
          <input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="btn primary" type="submit">Log in</button>
        </form>
        {error && <div className="error">{error}</div>}
        <p className="muted small">All demo passwords: demo123. Each browser window keeps its own login, so open one window per role.</p>
      </div>
    </div>
  );
}
