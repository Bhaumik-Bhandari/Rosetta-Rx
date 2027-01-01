import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getSession } from '../../auth/session.js';
import { getActivePatientId, isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { db } from '../../db/db.js';
import { apiRequest } from '../../services/apiClient.js';
import { lockVisit } from './visitLock.js';
import { VisitSummary } from './VisitSummary.jsx';
import './visit.css';
import { VisitDecisions } from './VisitDecisions.jsx';
import { loadVisitData } from './visitData.js';

export function VisitsPage() {
  const navigate = useNavigate();
  const [patientId, setPatientId] = useState('');
  const [data, setData] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selected, setSelected] = useState('');
  const [appointments, setAppointments] = useState([]);
  const [notes, setNotes] = useState([]);
  const [local, setLocal] = useState(false);
  const [error, setError] = useState('');
  const [pin, setPin] = useState('');
  const [pinAgain, setPinAgain] = useState('');
  const [consent, setConsent] = useState(false);
  const [caregiver, setCaregiver] = useState(false);
  const [share, setShare] = useState({ medicines: true, allergies: true, warnings: true, question: true });
  const [question, setQuestion] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(id) {
    const [view, isLocal, cached, saved] = await Promise.all([loadVisitData(id), isLocalFamilyProfile(id),
      db.visit_appointments.where('patientId').equals(id).toArray(),
      db.visit_notes.where('patientId').equals(id).toArray()]);
    setData(view); setLocal(isLocal); setAppointments(cached); setNotes(saved);
    if (!isLocal && navigator.onLine) {
      try {
        const [availability, bookings] = await Promise.all([apiRequest('/slots'),
          apiRequest('/visit-appointments?patientId=' + encodeURIComponent(id))]);
        setSlots(availability.slots); setAppointments(bookings.appointments);
        await db.transaction('rw', db.visit_appointments, async () => {
          await db.visit_appointments.where('patientId').equals(id).delete();
          await db.visit_appointments.bulkPut(bookings.appointments);
        });
      } catch { setError('Booking is unavailable. Cached visits remain available offline.'); }
    }
  }
  useEffect(() => {
    let active = true;
    async function start() {
      const session = await getSession();
      const requested = new window.URLSearchParams(window.location.search).get('patientId');
      const id = requested || await getActivePatientId(session);
      if (!id || !active) return;
      const view = await loadVisitData(id);
      const localProfile = await db.family_profiles.get(id);
      const allowed = session && (session.user.role === 'supervisor' || session.user.patientId === id ||
        (session.user.role === 'worker' && view.patient?.createdBy === session.user.id) ||
        localProfile?.ownerId === session.user.id);
      if (!allowed) { setError('This patient is unavailable.'); return; }
      setPatientId(id);
      await load(id);
    }
    start().catch(() => setError('Could not load visit data.'));
    return () => { active = false; };
  }, []);

  async function book() {
    const slot = slots[Number(selected)];
    if (selected === '' || !slot) return;
    setBusy(true); setError('');
    try {
      const { appointment } = await apiRequest('/appointments', { method: 'POST',
        body: JSON.stringify({ patientId, doctorId: slot.doctorId, slot: slot.start }) });
      await db.visit_appointments.put(appointment);
      setSelected(''); await load(patientId);
    } catch (e) { setError(e.message || 'Booking failed.'); }
    finally { setBusy(false); }
  }
  async function closeBooking(id, status) {
    setBusy(true); setError('');
    try {
      const { appointment } = await apiRequest('/appointments/' + encodeURIComponent(id), { method: 'PUT',
        body: JSON.stringify({ status }) });
      await db.visit_appointments.put(appointment); await load(patientId);
    } catch (e) { setError(e.message || 'Cancellation failed.'); }
    finally { setBusy(false); }
  }
  async function startVisit(event) {
    event.preventDefault();
    if (pin !== pinAgain || !/^\d{4,8}$/.test(pin) || !consent) {
      setError('Confirm consent and enter the same 4–8 digit PIN twice.'); return;
    }
    setBusy(true); setError('');
    try {
      const session = await getSession();
      if (session?.user.role === 'worker' && !caregiver) { setError('Record the patient’s agreement as caregiver before continuing.'); return; }
      await lockVisit(pin, { patientId, visitId: crypto.randomUUID(), consentAt: new Date().toISOString(),
        caregiverAgreed: caregiver, share, question: share.question ? question : '',
        ...(appointmentId ? { appointmentId } : {}), userId: session.user.id });
      navigate('/visit/locked', { replace: true });
    } catch { setError('Could not start Doctor mode.'); }
    finally { setBusy(false); }
  }
  if (!data?.patient) return <p role="status">{error || (patientId ? 'Loading visit data…' : 'Select a patient to open visits.')}</p>;
  return <section className="form-stack"><h1>Hand-over Visit</h1>
    <p>Fictional demo doctors only. Visit notes are entered during visit, not verified. The paper prescription remains the real one.</p>
    {error && <p role="alert">{error}</p>}
    <section className="card form-stack"><h2>Book a demo doctor</h2>
      {local ? <p>Device-only family profiles cannot book online. Doctor mode is available offline.</p> :
        <><p>Booking requires internet.</p><label>Available slot<select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Choose a slot</option>{slots.map((slot, index) => <option key={slot.doctorId + slot.start} value={index}>
            {slot.doctorName} · {new Date(slot.start).toLocaleString()}</option>)}</select></label>
          <button className="button" disabled={busy || selected === ''} onClick={book}>Book slot</button></>}
      {appointments.map((a) => <article key={a.id}><p>{a.doctorName || 'Demo doctor'} · {new Date(a.slotStart).toLocaleString()} · {a.status}</p>
        {['confirmed','requested'].includes(a.status) && <button className="button secondary" disabled={busy} onClick={() => closeBooking(a.id, 'cancelled')}>Cancel booking</button>}
        {a.status === 'confirmed' && <button className="button secondary" disabled={busy} onClick={() => closeBooking(a.id, 'completed')}>Mark completed</button>}
      </article>)}
    </section>
    <section className="card form-stack"><h2>Show doctor</h2>
      <p>Choose what to share. Medicine changes require sharing medicines, allergies and warnings. The PIN is a demo safeguard.</p>
      <form className="form-stack" onSubmit={startVisit}>
        {Object.keys(share).map((key) => <label key={key}><input type="checkbox" checked={share[key]}
          onChange={(e) => setShare({ ...share, [key]: e.target.checked })} /> Share {key}</label>)}
        {share.question && <label>Patient’s question<input maxLength={1000} value={question} onChange={(e) => setQuestion(e.target.value)} /></label>}
        <label>Booking (optional)<select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)}>
          <option value="">No booking</option>{appointments.filter((a) => a.status === 'confirmed').map((a) =>
            <option key={a.id} value={a.id}>{a.doctorName} · {new Date(a.slotStart).toLocaleString()}</option>)}</select></label>
        <label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> Patient consents to this sharing</label>
        <label><input type="checkbox" checked={caregiver} onChange={(e) => setCaregiver(e.target.checked)} /> Caregiver records that the patient agreed</label>
        <label>Set PIN<input type="password" inputMode="numeric" autoComplete="new-password" value={pin} onChange={(e) => setPin(e.target.value)} required /></label>
        <label>Confirm PIN<input type="password" inputMode="numeric" autoComplete="new-password" value={pinAgain} onChange={(e) => setPinAgain(e.target.value)} required /></label>
        <button className="button" disabled={busy}>Enter Doctor mode</button>
      </form>
      <VisitSummary data={data} share={share} question={question} className="visit-print-summary print-only" />
      <button className="button secondary" onClick={() => window.print()}>Print shared summary</button>
      <Link to={data.patient.id ? '/patients/' + patientId + '/medicines' : '/medicines'}>Open printable medicine summary</Link>
    </section>
    <section className="card"><h2>Confirmed visit notes</h2>
      {!notes.length && <p>No confirmed notes yet.</p>}
      {notes.map((note) => <article key={note.id}><h3>{new Date(note.confirmedAt).toLocaleString()}</h3>
        <p>Entered during visit, not verified</p><p>{note.note}</p>
        {note.diagnosis && <p>Diagnosis (visit entry): {note.diagnosis}</p>}
        <VisitDecisions note={note} data={data} />
      </article>)}
    </section>
  </section>;
}
