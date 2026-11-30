import { useEffect, useState } from 'react';
import Dashboard from './AdminDashboard';
import AdminIncidents from './AdminIncidents';
import Settings from './Settings';
import AuditLog from './AuditLog';

const TABS = [
  ['dashboard', 'Dashboard'],
  ['incidents', 'Incidents'],
  ['settings', 'Zones & roster'],
  ['audit', 'Audit log'],
] as const;
type Tab = (typeof TABS)[number][0];

export default function AdminApp({ openIncident, onOpened }: { openIncident: number | null; onOpened: () => void }) {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => { if (openIncident) { setSelected(openIncident); setTab('incidents'); onOpened(); } }, [openIncident, onOpened]);

  return (
    <>
      <nav className="tabs">
        {TABS.map(([k, label]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{label}</button>)}
      </nav>
      {tab === 'dashboard' && <Dashboard onOpen={(id) => { setSelected(id); setTab('incidents'); }} />}
      {tab === 'incidents' && <AdminIncidents selected={selected} onSelect={setSelected} />}
      {tab === 'settings' && <Settings />}
      {tab === 'audit' && <AuditLog />}
    </>
  );
}
