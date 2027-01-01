/** @file client/src/app/Layout.jsx - Provides the shared shell and role-aware navigation for authenticated pages. @owner A @author A (written with ChatGPT during the foundation task) @explain The shell keeps the safety banner and connection chip visible while page content changes. Patient users get the patient-first navigation, while workers and supervisors retain their minimal Patients link. @dependsOn React Router, session service, DemoBanner, SyncChip @usedBy app/routes.jsx @contract none @status real */
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { getSession, clearSession } from '../auth/session.js';
import { DemoBanner } from './DemoBanner.jsx';
import { SyncChip } from './SyncChip.jsx';
import { startSync } from '../sync/syncService.js';
import { useTranslation } from 'react-i18next';
import { VisitReminder } from '../features/visit/VisitReminder.jsx';
import { ReminderRunner } from '../features/reminders/ReminderRunner.jsx';
import { db } from '../db/db.js';
import { APP_NAME } from '../../../shared/constants/app.js';

export function Layout() {
  const { t } = useTranslation();
  const [session, setSession] = useState(null);
  const [stalePatient, setStalePatient] = useState(null);
  const navigate = useNavigate();
  useEffect(() => { getSession().then(setSession); }, []);
  useEffect(() => session ? startSync() : undefined, [session]);
  useEffect(() => {
    const refresh = () => { db.meta.get('staleDemoPatient').then((entry) => setStalePatient(entry?.value || null)).catch(() => {}); };
    refresh();
    window.addEventListener('rosetta-sync', refresh);
    return () => window.removeEventListener('rosetta-sync', refresh);
  }, []);
  async function signOut() { await clearSession(); navigate('/login', { replace: true }); }
  return <div className="min-h-screen">
    <DemoBanner />
    <ReminderRunner session={session?.user.role === 'patient' ? session : null} />
    <header className="topbar">
      <Link className="brand" to={session?.user.role === 'patient' ? '/today' : '/patients'}>{APP_NAME}</Link>
      {session?.user.role === 'patient' ? <nav className="patient-nav" aria-label="Patient navigation">
        <Link to="/today">{t('nav.today')}</Link><Link to="/medicines">{t('nav.medicines')}</Link><Link to="/scan">{t('nav.scan')}</Link>
        <Link to="/records">{t('nav.records')}</Link><Link to="/family">{t('nav.family')}</Link>
        <Link to="/visits">Visits</Link><Link to="/card">{t('nav.card')}</Link><Link to="/settings">{t('nav.settings')}</Link>
      </nav> : session?.user.role === 'doctor' ? null : <nav><Link to="/patients">Patients</Link></nav>}
      <div className="flex items-center gap-3"><SyncChip link />{session && <span className="small">{session.user.role}</span>}<button className="button secondary" onClick={signOut}>{t('nav.signOut')}</button></div>
    </header>
    {session?.user.role === 'patient' && stalePatient === session.user.patientId && <aside className="card" role="status">
      <p>{t('common.stale')}</p><button className="button secondary" onClick={signOut}>{t('nav.signOut')}</button>
    </aside>}
    {session?.user.role === 'patient' && <VisitReminder session={session} />}
    <main className="page"><Outlet /></main>
  </div>;
}
