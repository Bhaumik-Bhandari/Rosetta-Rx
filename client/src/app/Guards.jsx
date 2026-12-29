/** @file client/src/app/Guards.jsx - Protects app pages with the cached login session. @owner A @author A (written with ChatGPT during the foundation task) @explain A protected route redirects to the login page if the stored session has expired or is missing. @dependsOn react-router-dom, auth/session.js @usedBy app/routes.jsx @contract none @status real */
import { Navigate, useLocation } from 'react-router-dom';
import { getSession } from '../auth/session.js';
import { useEffect, useState } from 'react';
import { DOCTOR_MODE_EVENT, DOCTOR_MODE_PATH, isDoctorAllowedPath, isDoctorModeActive } from '../features/doctor/doctorMode.js';
import { useTranslation } from 'react-i18next';

export function RequireAuth({ children }) {
  const { t } = useTranslation();
  const [session, setSession] = useState(undefined);
  const location = useLocation();
  const [doctorLocked, setDoctorLocked] = useState(() => isDoctorModeActive());
  useEffect(() => { const sync = () => setDoctorLocked(isDoctorModeActive()); sync(); window.addEventListener(DOCTOR_MODE_EVENT, sync); return () => window.removeEventListener(DOCTOR_MODE_EVENT, sync); }, []);
  useEffect(() => { getSession().then(setSession).catch(() => setSession(null)); }, []);
  if (session === undefined) return <p className="p-6" role="status">{t('access.sessionLoading')}</p>;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (doctorLocked && !isDoctorAllowedPath(location.pathname)) return <Navigate to={DOCTOR_MODE_PATH} replace />;
  return children;
}
