/** @file client/src/app/routes.jsx - Maps URLs to login, patient and role placeholder screens. @owner A @author A (written with ChatGPT during the foundation task) @explain Public login and protected screens share a role-aware route table. Patient navigation starts at Today and future screens remain clear placeholders. @dependsOn React Router, Layout, Guards, LoginPage, TodayPage and patient feature @usedBy client/src/App.jsx @contract DoseLog and shared client records @status real */
import { VisitsPage } from '../features/visit/VisitsPage.jsx';
import { LockedVisitPage } from '../features/visit/LockedVisitPage.jsx';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout.jsx';
import { DoseHistoryPage } from '../features/timeline/DoseHistoryPage.jsx';
import { QrCardPage } from '../features/qr/QrCardPage.jsx';
import { NotFoundPage } from './NotFoundPage.jsx';
import { SyncStatusPage } from './SyncStatusPage.jsx';
import { RequireAuth } from './Guards.jsx';
import { LoginPage } from '../auth/LoginPage.jsx';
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
import { getActivePatientId } from '../db/repos/familyProfiles.js';
import { getSession } from '../auth/session.js';
import { useEffect, useState } from 'react';

function PatientPageComingLater({ title }) {
  return <section className="card"><h1>{title}</h1><p>This patient page is planned for a later stage.</p></section>;
}

function RolePlaceholder({ role }) {
  const label = role === 'doctor' ? 'doctor' : 'supervisor';
  return <section className="card"><h1>{role === 'doctor' ? 'Doctor view' : 'Supervisor view'} coming later</h1><p>The doctor view is coming later. This prototype is currently focused on patients.</p><p>Signed in as {label}.</p></section>;
}

function HomeRedirect() {
  const [session, setSession] = useState(null);
  useEffect(() => { getSession().then(setSession); }, []);
  if (!session) return <p>Loading home…</p>;
  if (session.user.role === 'patient') return <Navigate to="/today" replace />;
  if (session.user.role === 'doctor') return <Navigate to="/doctor" replace />;
  if (session.user.role === 'supervisor') return <Navigate to="/supervisor" replace />;
  return <Navigate to="/patients" replace />;
}

function PatientScanRedirect() {
  const [patientId, setPatientId] = useState(undefined);
  useEffect(() => {
    getSession().then(getActivePatientId).then(setPatientId).catch(() => setPatientId(null));
  }, []);
  if (patientId === undefined) return <p>Loading scan…</p>;
  return patientId
    ? <Navigate to={'/patients/' + patientId + '/capture'} replace />
    : <PatientPageComingLater title="Scan" />;
}
export function AppRoutes() {
  return <Routes>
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
      <Route path="/patients/:id/records" element={<RecordsPage />} />
      <Route path="/patients/:id/edit" element={<PatientEditPage />} />
      <Route path="/family" element={<FamilyPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/sync-status" element={<SyncStatusPage />} />
      <Route path="/card" element={<QrCardPage />} />
      <Route path="/dose-history" element={<DoseHistoryPage />} />
      <Route path="/doctor" element={<RolePlaceholder role="doctor" />} />
      <Route path="/supervisor" element={<RolePlaceholder role="supervisor" />} />
      <Route path="/patients/:id" element={<PatientDetail />} />
      <Route path="/patients/:id/medicines" element={<MedicinesPage />} />
      <Route path="/patients/:id/prescription" element={<ManualPrescriptionPage />} />
      <Route path="/patients/:id/capture" element={<CapturePage />} />
      <Route path="/prescriptions/:id/review" element={<ReviewPage />} />
      <Route path="/prescriptions/:id/safety" element={<SafetyPage />} />
      <Route path="/prescriptions/:id/schedule" element={<SchedulePage />} />
      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>;
}
