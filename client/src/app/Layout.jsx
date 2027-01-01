/** @file client/src/app/Layout.jsx - Provides the shared shell and role-aware navigation for authenticated pages. @owner A @author A (written with ChatGPT during the foundation task) @explain The shell keeps the safety banner and connection chip visible while page content changes, displays the active patient name for patient accounts, and scopes Simple mode strictly to the active patient (never leaking to other patients, doctors, staff, Doctor mode, or login). @dependsOn React Router, session service, DemoBanner, SyncChip, doctorMode.js, preferences.js @usedBy app/routes.jsx @contract none @status real */
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { getSession, clearSession } from '../auth/session.js';
import { DemoBanner } from './DemoBanner.jsx';
import { SyncChip } from './SyncChip.jsx';
import { startSync } from '../sync/syncService.js';
import { useTranslation } from 'react-i18next';
import { VisitReminder } from '../features/visit/VisitReminder.jsx';
import { ReminderRunner } from '../features/reminders/ReminderRunner.jsx';
import { DOCTOR_MODE_EVENT, isDoctorModeActive } from '../features/doctor/doctorMode.js';
import { db } from '../db/db.js';
import { getActivePatientId } from '../db/repos/familyProfiles.js';
import { getPatient } from '../db/repos/patients.js';
import { applySimpleMode, syncSimpleModeForContext } from '../features/elderly/preferences.js';
import { APP_NAME } from '../../../shared/constants/app.js';
import { isNavItemActive, PATIENT_NAV_GROUPS } from './navGroups.js';
import { SectionTabs } from './SectionTabs.jsx';
import { UserMenu } from './UserMenu.jsx';
import { AuthenticatedVideoBackground } from './AuthenticatedVideoBackground.tsx';
import { CapsuleIntro } from '../features/visuals3d/CapsuleIntro.jsx';

export function Layout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [session, setSession] = useState(null);
  const [activePatientId, setActivePatientId] = useState('');
  const [activePatientName, setActivePatientName] = useState('');
  const [stalePatient, setStalePatient] = useState(null);
  const [doctorLocked, setDoctorLocked] = useState(() => isDoctorModeActive());
  const navigate = useNavigate();

  const refreshActivePatient = useCallback(async (currentSession) => {
    if (!currentSession || currentSession.user?.role !== 'patient') {
      setActivePatientId('');
      setActivePatientName('');
      return;
    }
    try {
      const id = await getActivePatientId(currentSession);
      setActivePatientId(id || '');
      const record = id ? await getPatient(id) : null;
      setActivePatientName(record?.name || '');
    } catch {
      setActivePatientId(currentSession.user.patientId || '');
      setActivePatientName('');
    }
  }, []);

  useEffect(() => {
    getSession().then((current) => {
      setSession(current);
      refreshActivePatient(current).catch(() => {});
    });
  }, [refreshActivePatient]);

  useEffect(() => session && !doctorLocked ? startSync() : undefined, [session, doctorLocked]);

  useEffect(() => {
    const syncLock = () => setDoctorLocked(isDoctorModeActive());
    syncLock();
    window.addEventListener(DOCTOR_MODE_EVENT, syncLock);
    return () => window.removeEventListener(DOCTOR_MODE_EVENT, syncLock);
  }, []);

  useEffect(() => {
    syncSimpleModeForContext({ session, activePatientId, doctorLocked });
  }, [session, activePatientId, doctorLocked]);

  useEffect(() => {
    const refresh = () => {
      db.meta.get('staleDemoPatient').then((entry) => setStalePatient(entry?.value || null)).catch(() => {});
      if (session) refreshActivePatient(session).catch(() => {});
    };
    refresh();
    window.addEventListener('rosetta-sync', refresh);
    window.addEventListener('rosetta-patient-change', refresh);
    return () => {
      window.removeEventListener('rosetta-sync', refresh);
      window.removeEventListener('rosetta-patient-change', refresh);
    };
  }, [session, refreshActivePatient]);

  async function signOut() {
    applySimpleMode(false);
    await clearSession();
    navigate('/login', { replace: true });
  }

  const role = session?.user?.role;
  const homePath = role === 'patient' ? '/today' : role === 'doctor' ? '/doctor' : role === 'supervisor' ? '/supervisor' : '/patients';
  const menuName = role === 'patient'
    ? (activePatientName || session?.user?.name || session?.user?.email || '')
    : (session?.user?.name || session?.user?.email || '');

  return <div className="app-shell min-h-screen">
    {!doctorLocked && <AuthenticatedVideoBackground />}
    {!doctorLocked && session && <CapsuleIntro />}
    <div className="app-content">
      <DemoBanner />
      {!doctorLocked && <ReminderRunner session={role === 'patient' ? session : null} />}
      <header className="topbar">
        {doctorLocked
          ? <span className="brand">{APP_NAME} · Doctor mode</span>
          : <Link className="brand brand-lockup" to={homePath}>
              <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <rect x="1" y="1" width="26" height="26" rx="8" fill="rgba(13, 148, 136, 0.22)" stroke="rgba(94, 234, 212, 0.34)" />
                <rect x="6.5" y="10.5" width="15" height="7" rx="3.5" transform="rotate(-35 14 14)" stroke="#f8fafc" strokeWidth="1.6" />
                <line x1="12.2" y1="11.4" x2="15.8" y2="16.6" stroke="#5eead4" strokeWidth="1.6" />
              </svg>
              <span>{APP_NAME}</span>
            </Link>}
        {!doctorLocked && (role === 'patient' ? (
          <nav className="patient-nav" aria-label={t('shell.patientNav')}>
            {PATIENT_NAV_GROUPS.map((item) => {
              const active = isNavItemActive(item, pathname);
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  className={active ? 'active' : undefined}
                  aria-current={active ? 'page' : undefined}
                >
                  {t(item.labelKey)}
                </Link>
              );
            })}
          </nav>
        ) : role === 'doctor' ? (
          <nav className="patient-nav" aria-label={t('shell.doctorNav')}>
            <NavLink to="/doctor">{t('nav.doctorView')}</NavLink>
          </nav>
        ) : role === 'supervisor' ? (
          <nav className="patient-nav" aria-label={t('shell.supervisorNav')}>
            <NavLink to="/supervisor">{t('nav.supervisorView')}</NavLink>
            <NavLink to="/patients">{t('nav.patients')}</NavLink>
            <NavLink to="/caregiver">{t('nav.caregiver')}</NavLink>
          </nav>
        ) : (
          <nav className="patient-nav" aria-label={t('shell.staffNav')}>
            <NavLink to="/patients">{t('nav.patients')}</NavLink>
            <NavLink to="/caregiver">{t('nav.caregiver')}</NavLink>
          </nav>
        ))}
        {!doctorLocked && (
          <div className="topbar-actions">
            <SyncChip link />
            <UserMenu
              displayName={menuName}
              email={session?.user?.email || ''}
              role={role || ''}
              onSignOut={signOut}
            />
          </div>
        )}
      </header>
      {!doctorLocked && role === 'patient' && stalePatient === session.user.patientId && <aside className="card" role="status">
        <p>{t('common.stale')}</p><button className="button secondary" onClick={signOut}>{t('nav.signOut')}</button>
      </aside>}
      {!doctorLocked && role === 'patient' && <VisitReminder session={session} />}
       <main className="page">
        <SectionTabs role={role} doctorLocked={doctorLocked} />
        <Outlet />
      </main>
    </div>
  </div>;
}
