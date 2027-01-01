/** @file client/src/app/routes.jsx - Maps URLs to login, patient and role placeholder screens. @owner A @author A (written with ChatGPT during the foundation task) @explain Public login and protected screens share a role-aware route table. Patient navigation starts at Today and future screens remain clear placeholders. @dependsOn React Router, Layout, Guards, LoginPage, TodayPage and patient feature @usedBy client/src/App.jsx @contract DoseLog and shared client records @status real */
import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VisitsPage } from '../features/visit/VisitsPage.jsx';
import { LockedVisitPage } from '../features/visit/LockedVisitPage.jsx';
import { Layout } from './Layout.jsx';
import { RequireAuth } from './Guards.jsx';
import { PatientAccessGuard } from './PatientAccessGuard.jsx';
import { LoginPage } from '../auth/LoginPage.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';
import { getActivePatientId } from '../db/repos/familyProfiles.js';
import { getSession } from '../auth/session.js';

const MosslineLandingPage = lazy(() => import('../features/landing/MosslineLandingPage.jsx').then((m) => ({ default: m.MosslineLandingPage })));
const TeamMembersPage = lazy(() => import('../features/team/TeamMembersPage.jsx').then((m) => ({ default: m.TeamMembersPage })));
const ProjectDetailsPage = lazy(() => import('../features/project/ProjectDetailsPage.jsx').then((m) => ({ default: m.ProjectDetailsPage })));
const DoseHistoryPage = lazy(() => import('../features/timeline/DoseHistoryPage.jsx').then((m) => ({ default: m.DoseHistoryPage })));
const QrCardPage = lazy(() => import('../features/qr/QrCardPage.jsx').then((m) => ({ default: m.QrCardPage })));
const SyncStatusPage = lazy(() => import('./SyncStatusPage.jsx').then((m) => ({ default: m.SyncStatusPage })));
const PatientsPage = lazy(() => import('../features/patients/PatientsPage.jsx').then((m) => ({ default: m.PatientsPage })));
const PatientDetail = lazy(() => import('../features/patients/PatientDetail.jsx').then((m) => ({ default: m.PatientDetail })));
const ManualPrescriptionPage = lazy(() => import('../features/capture/ManualPrescriptionPage.jsx').then((m) => ({ default: m.ManualPrescriptionPage })));
const SafetyPage = lazy(() => import('../features/safety/SafetyPage.jsx').then((m) => ({ default: m.SafetyPage })));
const SchedulePage = lazy(() => import('../features/schedule/SchedulePage.jsx').then((m) => ({ default: m.SchedulePage })));
const CapturePage = lazy(() => import('../features/capture/CapturePage.jsx').then((m) => ({ default: m.CapturePage })));
const ReviewPage = lazy(() => import('../features/review/ReviewPage.jsx').then((m) => ({ default: m.ReviewPage })));
const MedicinesPage = lazy(() => import('../features/safety/MedicinesPage.jsx').then((m) => ({ default: m.MedicinesPage })));
const TodayPage = lazy(() => import('../features/today/TodayPage.jsx').then((m) => ({ default: m.TodayPage })));
const RecordsPage = lazy(() => import('../features/records/RecordsPage.jsx').then((m) => ({ default: m.RecordsPage })));
const ConflictsPage = lazy(() => import('../features/records/ConflictsPage.jsx').then((m) => ({ default: m.ConflictsPage })));
const PatientEditPage = lazy(() => import('../features/patients/PatientEditPage.jsx').then((m) => ({ default: m.PatientEditPage })));
const SettingsPage = lazy(() => import('../features/elderly/SettingsPage.jsx').then((m) => ({ default: m.SettingsPage })));
const FamilyPage = lazy(() => import('../features/family/FamilyPage.jsx').then((m) => ({ default: m.FamilyPage })));
const DoctorModePage = lazy(() => import('../features/doctor/DoctorModePage.jsx').then((m) => ({ default: m.DoctorModePage })));
const DoctorDashboardPage = lazy(() => import('../features/doctor/DoctorDashboardPage.jsx').then((m) => ({ default: m.DoctorDashboardPage })));
const SupervisorDashboardPage = lazy(() => import('../features/supervisor/SupervisorDashboardPage.jsx').then((m) => ({ default: m.SupervisorDashboardPage })));
const BookingPage = lazy(() => import('../features/booking/BookingPage.jsx').then((m) => ({ default: m.BookingPage })));
const BagCheckPage = lazy(() => import('../features/safety/BagCheckPage.jsx').then((m) => ({ default: m.BagCheckPage })));
const CaregiverPage = lazy(() => import('../features/family/CaregiverPage.jsx').then((m) => ({ default: m.CaregiverPage })));
const CaregiverView = lazy(() => import('../features/family/CaregiverPage.jsx').then((m) => ({ default: m.CaregiverView })));

function PatientPageComingLater({ title }) {
  const { t } = useTranslation();
  return <section className="card"><h1>{title}</h1><p>{t('shell.scanUnavailable')}</p></section>;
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

function RouteFallback() {
  const { t } = useTranslation();
  return <p role="status" className="route-loading">{t('shell.homeLoading')}</p>;
}

export function AppRoutes() {
  return <Suspense fallback={<RouteFallback />}>
    <Routes>
      <Route path="/" element={<MosslineLandingPage />} />
      <Route path="/team" element={<TeamMembersPage />} />
      <Route path="/project" element={<ProjectDetailsPage />} />
      <Route path="/login" element={<LoginPage />} />
       <Route path="/visit/locked" element={<LockedVisitPage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="/patients" element={<PatientsPage />} />
        <Route path="/today" element={<TodayPage />} />
         <Route path="/visits" element={<VisitsPage />} />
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
    </Routes>
  </Suspense>;
}
