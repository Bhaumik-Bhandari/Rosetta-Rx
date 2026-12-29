/** @file client/src/app/routes.jsx - Maps URLs to login, patient and role placeholder screens. @owner A @author A (written with ChatGPT during the foundation task) @explain Public login and protected screens share a role-aware route table. Patient navigation starts at Today and future screens remain clear placeholders. @dependsOn React Router, Layout, Guards, LoginPage, TodayPage and patient feature @usedBy client/src/App.jsx @contract DoseLog and shared client records @status real */
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout.jsx';
import { DoseHistoryPage } from '../features/timeline/DoseHistoryPage.jsx';
import { QrCardPage } from '../features/qr/QrCardPage.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';
import { SyncStatusPage } from './SyncStatusPage.jsx';
import { RequireAuth } from './Guards.jsx';
import { PatientAccessGuard } from './PatientAccessGuard.jsx';
import { LoginPage } from '../auth/LoginPage.jsx';
import { MosslineLandingPage } from '../features/landing/MosslineLandingPage.jsx';
import { TeamMembersPage } from '../features/team/TeamMembersPage.jsx';
import { PatientsPage } from '../features/patients/PatientsPage.jsx';
import { PatientDetail } from '../features/patients/PatientDetail.jsx';
import { ManualPrescriptionPage } from '../features/capture/ManualPrescriptionPage.jsx';
import { SafetyPage } from '../features/safety/SafetyPage.jsx';
import { SchedulePage } from '../features/schedule/SchedulePage.jsx';
import { CapturePage } from '../features/capture/CapturePage.jsx';
import { ReviewPage } from '../features/review/ReviewPage.jsx';
import { MedicinesPage } from '../features/safety/MedicinesPage.jsx';
import { TodayPage } from '../features/today/TodayPage.jsx';
import { RecordsPage } from '../features/records/RecordsPage.jsx';
import { ConflictsPage } from '../features/records/ConflictsPage.jsx';
import { PatientEditPage } from '../features/patients/PatientEditPage.jsx';
import { SettingsPage } from '../features/elderly/SettingsPage.jsx';
import { FamilyPage } from '../features/family/FamilyPage.jsx';
import { DoctorModePage } from '../features/doctor/DoctorModePage.jsx';
import { DoctorDashboardPage } from '../features/doctor/DoctorDashboardPage.jsx';
import { SupervisorDashboardPage } from '../features/supervisor/SupervisorDashboardPage.jsx';
import { BookingPage } from '../features/booking/BookingPage.jsx';
import { BagCheckPage } from '../features/safety/BagCheckPage.jsx';
import { CaregiverPage, CaregiverView } from '../features/family/CaregiverPage.jsx';
import { getActivePatientId } from '../db/repos/familyProfiles.js';
import { getSession } from '../auth/session.js';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

function PatientPageComingLater({ title }) {
  const { t } = useTranslation();
  return <section className="card"><h1>{title}</h1><p>{t('shell.scanUnavailable')}</p></section>;
}

function RolePlaceholder({ role }) {
  const { t } = useTranslation();
  return <section className="card"><h1>{t('shell.' + role + 'Title')}</h1><p>{t('shell.' + role + 'Help')}</p><p>{t('shell.signedInAs', { role: t('shell.' + role) })}</p></section>;
}

function HomeRedirect() {
  const { t } = useTranslation();
  const [session, setSession] = useState(null);
  useEffect(() => { getSession().then((value) => setSession(value || false)).catch(() => setSession(false)); }, []);
  if (session === false) return <Navigate to="/login" replace />;
  if (!session) return <p role="status">{t('shell.homeLoading')}</p>;
  if (session.user.role === 'patient') return <Navigate to="/today" replace />;
  if (session.user.role === 'doctor') return <Navigate to="/doctor" replace />;
  if (session.user.role === 'supervisor') return <Navigate to="/supervisor" replace />;
  return <Navigate to="/patients" replace />;
}

function PatientScanRedirect() {
  const { t } = useTranslation();
  const [patientId, setPatientId] = useState(undefined);
  useEffect(() => {
    getSession().then(getActivePatientId).then(setPatientId).catch(() => setPatientId(null));
  }, []);
  if (patientId === undefined) return <p role="status">{t('shell.scanLoading')}</p>;
  return patientId
    ? <Navigate to={'/patients/' + patientId + '/capture'} replace />
    : <PatientPageComingLater title={t('nav.scan')} />;
}
export function AppRoutes() {
  return <Routes>
    <Route path="/" element={<MosslineLandingPage />} />
    <Route path="/team" element={<TeamMembersPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route element={<RequireAuth><Layout /></RequireAuth>}>
      <Route path="/patients" element={<PatientsPage />} />
      <Route path="/today" element={<TodayPage />} />
      <Route path="/scan" element={<PatientScanRedirect />} />
      <Route path="/medicines" element={<MedicinesPage />} />
      <Route path="/records" element={<RecordsPage />} />
      <Route path="/conflicts" element={<ConflictsPage />} />
      <Route path="/patients/:id/records" element={<PatientAccessGuard><RecordsPage /></PatientAccessGuard>} />
      <Route path="/patients/:id/edit" element={<PatientAccessGuard><PatientEditPage /></PatientAccessGuard>} />
      <Route path="/family" element={<FamilyPage />} />
      <Route path="/caregiver" element={<CaregiverPage />} />
      <Route path="/caregiver/:shareId" element={<CaregiverView />} />
      <Route path="/doctor-mode" element={<DoctorModePage />} />
      <Route path="/booking" element={<BookingPage />} />
      <Route path="/bag-check" element={<BagCheckPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/sync-status" element={<SyncStatusPage />} />
      <Route path="/card" element={<QrCardPage />} />
      <Route path="/dose-history" element={<DoseHistoryPage />} />
      <Route path="/doctor" element={<DoctorDashboardPage />} />
      <Route path="/supervisor" element={<SupervisorDashboardPage />} />
      <Route path="/patients/:id" element={<PatientAccessGuard><PatientDetail /></PatientAccessGuard>} />
      <Route path="/patients/:id/medicines" element={<PatientAccessGuard><MedicinesPage /></PatientAccessGuard>} />
      <Route path="/patients/:id/prescription" element={<PatientAccessGuard><ManualPrescriptionPage /></PatientAccessGuard>} />
      <Route path="/patients/:id/capture" element={<PatientAccessGuard><CapturePage /></PatientAccessGuard>} />
      <Route path="/prescriptions/:id/review" element={<PatientAccessGuard prescription><ReviewPage /></PatientAccessGuard>} />
      <Route path="/prescriptions/:id/safety" element={<PatientAccessGuard prescription><SafetyPage /></PatientAccessGuard>} />
      <Route path="/prescriptions/:id/schedule" element={<PatientAccessGuard prescription><SchedulePage /></PatientAccessGuard>} />
      <Route path="/home" element={<HomeRedirect />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>;
}
