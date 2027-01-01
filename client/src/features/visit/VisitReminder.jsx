import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../db/db.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';

export function VisitReminder({ session }) {
  const [next, setNext] = useState(null);
  useEffect(() => {
    let active = true;
    async function check() {
      const id = await getActivePatientId(session);
      const rows = id ? await db.visit_appointments.where('patientId').equals(id).toArray() : [];
      const now = Date.now();
      const upcoming = rows.filter((a) => ['confirmed','requested'].includes(a.status) &&
        Date.parse(a.slotStart) >= now && Date.parse(a.slotStart) - now <= 86400000)
        .sort((a,b) => a.slotStart.localeCompare(b.slotStart))[0];
      if (active) setNext(upcoming || null);
    }
    const refresh = () => { check().catch(() => {}); };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('rosetta-sync', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('rosetta-sync', refresh); };
  }, [session]);
  if (!next) return null;
  return <aside className="card no-print" role="status">
    <strong>Upcoming demo visit</strong> · {next.doctorName || 'Demo doctor'} · {new Date(next.slotStart).toLocaleString()}
    <Link className="button secondary" to="/visits">Visit details</Link>
  </aside>;
}
