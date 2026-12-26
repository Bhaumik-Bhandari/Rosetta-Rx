/** @file client/src/app/Guards.jsx - Protects app pages with the cached login session. @owner A @author A (written with ChatGPT during the foundation task) @explain A protected route redirects to the login page if the stored session has expired or is missing. @dependsOn react-router-dom, auth/session.js @usedBy app/routes.jsx @contract none @status real */
import { Navigate, useLocation } from 'react-router-dom';
import { getSession } from '../auth/session.js';
import { useEffect, useState } from 'react';

export function RequireAuth({ children }) {
  const [session, setSession] = useState(undefined);
  const location = useLocation();
  useEffect(() => { getSession().then(setSession); }, []);
  if (session === undefined) return <p className="p-6">Loading session…</p>;
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
