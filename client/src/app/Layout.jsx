/** @file client/src/app/Layout.jsx - Provides the shared shell and role-aware navigation for authenticated pages. @owner A @author A (written with ChatGPT during the foundation task) @explain The shell keeps the safety banner and connection chip visible while page content changes, displays the active patient name for patient accounts, and scopes Simple mode strictly to the active patient (never leaking to other patients, doctors, staff, Doctor mode, or login). @dependsOn React Router, session service, DemoBanner, SyncChip, doctorMode.js, preferences.js @usedBy app/routes.jsx @contract none @status real */
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { getSession, clearSession } from '../auth/session.js';
import { DemoBanner } from './DemoBanner.jsx';
import { SyncChip } from './SyncChip.jsx';
import { startSync } from '../sync/syncService.js';
import { useTranslation } from 'react-i18next';
import { ReminderRunner } from '../features/reminders/ReminderRunner.jsx';
import { DOCTOR_MODE_EVENT, DOCTOR_MODE_PATH, isDoctorModeActive } from '../features/doctor/doctorMode.js';
import { db } from '../db/db.js';
import { getActivePatientId } from '../db/repos/familyProfiles.js';
import { getPatient } from '../db/repos/patients.js';
import { applySimpleMode, syncSimpleModeForContext } from '../features/elderly/preferences.js';
import { APP_NAME } from '../../../shared/constants/app.js';
import { AuthenticatedVideoBackground } from './AuthenticatedVideoBackground.tsx';
import { CapsuleIntro } from '../features/visuals3d/CapsuleIntro.jsx';

export function Layout() {
  const { t } = useTranslation();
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

  return <div className="app-shell min-h-screen">
    {!doctorLocked && <AuthenticatedVideoBackground />}
    {!doctorLocked && session && <CapsuleIntro />}
    <div className="app-content">
      <DemoBanner />
      {!doctorLocked && <ReminderRunner session={session?.user.role === 'patient' ? session : null} />}
      <header className="topbar">
        {doctorLocked
          ? <span className="brand">{APP_NAME} · Doctor mode</span>
          : <Link className="brand brand-lockup" to={session?.user.role === 'patient' ? '/today' : session?.user.role === 'doctor' ? '/doctor' : session?.user.role === 'supervisor' ? '/supervisor' : '/patients'}>
              <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <rect x="1" y="1" width="26" height="26" rx="8" fill="rgba(13, 148, 136, 0.22)" stroke="rgba(94, 234, 212, 0.34)" />
                <rect x="6.5" y="10.5" width="15" height="7" rx="3.5" transform="rotate(-35 14 14)" stroke="#f8fafc" strokeWidth="1.6" />
                <line x1="12.2" y1="11.4" x2="15.8" y2="16.6" stroke="#5eead4" strokeWidth="1.6" />
              </svg>
              <span>{APP_NAME}</span>
            </Link>}
        {!doctorLocked && (session?.user.role === 'patient' ? <nav className="patient-nav" aria-label="Patient navigation">
          <NavLink to="/today">{t('nav.today')}</NavLink><NavLink to="/medicines">{t('nav.medicines')}</NavLink><NavLink to="/bag-check">{t('nav.bagCheck')}</NavLink><NavLink to="/scan">{t('nav.scan')}</NavLink>
          <NavLink to="/records">{t('nav.records')}</NavLink><NavLink to="/family">{t('nav.family')}</NavLink>
          <NavLink to="/card">{t('nav.card')}</NavLink><NavLink to="/booking">{t('nav.book')}</NavLink><NavLink to={DOCTOR_MODE_PATH}>{t('nav.showDoctor')}</NavLink><NavLink to="/settings">{t('nav.settings')}</NavLink>
        </nav> : session?.user.role === 'doctor' ? <nav className="patient-nav" aria-label="Doctor navigation"><NavLink to="/doctor">{t('nav.doctorView')}</NavLink></nav> : session?.user.role === 'supervisor' ? <nav className="patient-nav" aria-label="Supervisor navigation"><NavLink to="/supervisor">{t('nav.supervisorView')}</NavLink><NavLink to="/patients">Patients</NavLink></nav> : <nav className="patient-nav"><NavLink to="/patients">Patients</NavLink></nav>)}
        {!doctorLocked && (
          <div className="topbar-actions">
            <SyncChip link />
            {session?.user.role === 'patient' && activePatientName && (
              <Link className="topbar-patient" to="/family" title={t('family.profiles')}>
                <span className="topbar-patient-dot" aria-hidden="true" />
                <span>{activePatientName}</span>
              </Link>
            )}
            {session && session.user.role !== 'patient' && <span className="topbar-role">{session.user.role}</span>}
            <button className="button secondary" onClick={signOut}>{t('nav.signOut')}</button>
          </div>
        )}
      </header>
      {!doctorLocked && session?.user.role === 'patient' && stalePatient === session.user.patientId && <aside className="card" role="status">
        <p>{t('common.stale')}</p><button className="button secondary" onClick={signOut}>{t('nav.signOut')}</button>
      </aside>}
      <main className="page"><Outlet /></main>
    </div>
  </div>;
}
