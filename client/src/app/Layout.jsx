/** @file client/src/app/Layout.jsx - Shared authenticated page shell and navigation. */
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { getSession, clearSession } from '../auth/session.js';
import { DemoBanner } from './DemoBanner.jsx';
import { SyncChip } from './SyncChip.jsx';
import { AuthenticatedVideoBackground } from './AuthenticatedVideoBackground.tsx';
import { APP_NAME } from '../../../shared/constants/app.js';

export function Layout() {
  const [session, setSession] = useState(null);
  const navigate = useNavigate();
  useEffect(() => { getSession().then(setSession); }, []);
  async function signOut() { await clearSession(); navigate('/login', { replace: true }); }
  return <div className="app-shell min-h-screen">
    <AuthenticatedVideoBackground />
    <div className="app-content">
      <DemoBanner />
      <header className="topbar">
        <Link className="brand" to="/patients">{APP_NAME}</Link>
        <nav aria-label="Main navigation"><Link to="/patients">Patients</Link></nav>
        <div className="flex items-center gap-3"><SyncChip />{session && <span className="small">{session.user.role}</span>}<button className="button secondary" onClick={signOut}>Sign out</button></div>
      </header>
      <main className="page"><Outlet /></main>
    </div>
  </div>;
}