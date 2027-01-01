import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { isVisitLocked } from './visitLock.js';

export function VisitGate({ children }) {
  const { pathname } = useLocation();
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    window.addEventListener('storage', update);
    window.addEventListener('rosetta-visit-lock', update);
    return () => {
      window.removeEventListener('storage', update);
      window.removeEventListener('rosetta-visit-lock', update);
    };
  }, []);
  if (isVisitLocked() && pathname !== '/visit/locked') return <Navigate to="/visit/locked" replace />;
  if (!isVisitLocked() && pathname === '/visit/locked') return <Navigate to="/visits" replace />;
  return children;
}
