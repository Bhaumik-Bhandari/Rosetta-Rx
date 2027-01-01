/**
 * @file client/src/features/doctor/DoctorDashboardPage.jsx - Demo doctor inbox, case view, and visit notes screen.
 * @owner A (interim; nextOwner B)
 * @author A (written with AI assistance)
 * @explain Signed-in demo doctors view scoped appointment requests, notifications, and shared patient records, inspect saved demo safety findings, update appointment status, and record unverified visit notes. Never displays "safe".
 * @dependsOn apiClient.js, doctorDashboard.js, medicineCards.js
 * @usedBy app/routes.jsx
 * @contract Appointment, Notification, Patient, Prescription in docs/CONTRACTS.md
 * @status real
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../../services/apiClient.js';
import { medicineCards } from '../safety/medicineCards.js';
import { indexPatients, nextAppointmentStatuses, sortAppointments, statusLabel, unreadNotificationCount } from './doctorDashboard.js';

function formatWhen(iso) {
  if (!iso) return 'Not scheduled';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? String(iso) : date.toLocaleString();
}

export function DoctorDashboardPage() {
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedAppointmentId, setSelectedAppointmentId] = useState('');
  const [timeline, setTimeline] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [caseLoading, setCaseLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [patientQuery, setPatientQuery] = useState('');
  const initializedRef = useRef(false);

  const loadOverview = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const [apptRes, patRes, noteRes] = await Promise.all([
        apiRequest('/appointments'),
        apiRequest('/patients'),
        apiRequest('/notifications'),
      ]);
      const nextAppointments = sortAppointments(apptRes.appointments || []);
      setAppointments(nextAppointments);
      setPatients(patRes.patients || []);
      setNotifications(noteRes.notifications || []);
      const first = nextAppointments[0];
      if (!initializedRef.current && first?.patientId) {
        initializedRef.current = true;
        setSelectedPatientId(first.patientId);
        setSelectedAppointmentId(first.id);
        setNoteDraft(first.doctorNotes || '');
      }
    } catch (failure) {
      setError(failure.message || 'Could not load doctor workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadCase = useCallback(async (patientId) => {
    if (!patientId) { setTimeline(null); return; }
    setCaseLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/patients/${patientId}/timeline`);
      setTimeline(data);
    } catch (failure) {
      setTimeline(null);
      setError(failure.message || 'Could not load patient case.');
    } finally {
      setCaseLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCase(selectedPatientId);
  }, [selectedPatientId, loadCase]);

  const patientMap = useMemo(() => indexPatients(patients), [patients]);
  const filteredPatients = useMemo(() => {
    const term = patientQuery.trim().toLowerCase();
    if (!term) return patients;
    return patients.filter((pat) => (
      (pat.name || '').toLowerCase().includes(term)
      || (pat.village || '').toLowerCase().includes(term)
    ));
  }, [patients, patientQuery]);
  const unreadCount = useMemo(() => unreadNotificationCount(notifications), [notifications]);
  const confirmedPrescriptions = useMemo(
    () => (timeline?.prescriptions || []).filter((rx) => rx.status === 'confirmed'),
    [timeline],
  );
  const findingCards = useMemo(() => (confirmedPrescriptions.length ? medicineCards(confirmedPrescriptions) : []), [confirmedPrescriptions]);
  const activeAppointment = useMemo(
    () => appointments.find((item) => item.id === selectedAppointmentId) || appointments.find((item) => item.patientId === selectedPatientId) || null,
    [appointments, selectedAppointmentId, selectedPatientId],
  );

  function openCase(patientId, appointment = null) {
    setFeedback('');
    setSelectedPatientId(patientId);
    setSelectedAppointmentId(appointment?.id || '');
    setNoteDraft(appointment?.doctorNotes || '');
  }

  async function updateStatus(appointmentId, status) {
    setBusyId(appointmentId);
    setFeedback('');
    setError('');
    try {
      const res = await apiRequest(`/appointments/${appointmentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setAppointments((prev) => sortAppointments(prev.map((item) => (item.id === appointmentId ? res.appointment : item))));
      setFeedback(`Appointment marked ${statusLabel(status).toLowerCase()}.`);
    } catch (failure) {
      setError(failure.message || 'Could not update appointment.');
    } finally {
      setBusyId('');
    }
  }

  async function saveNote(event) {
    event.preventDefault();
    if (!activeAppointment) return;
    setBusyId(activeAppointment.id);
    setFeedback('');
    setError('');
    try {
      const res = await apiRequest(`/appointments/${activeAppointment.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ note: noteDraft }),
      });
      setAppointments((prev) => prev.map((item) => (item.id === activeAppointment.id ? res.appointment : item)));
      setFeedback('Visit note saved (unverified demo note; paper prescription remains the real one).');
    } catch (failure) {
      setError(failure.message || 'Could not save visit note.');
    } finally {
      setBusyId('');
    }
  }

  async function markRead(notificationId) {
    setBusyId(notificationId);
    setError('');
    try {
      const res = await apiRequest(`/notifications/${notificationId}/read`, { method: 'POST' });
      setNotifications((prev) => prev.map((item) => (item.id === notificationId ? res.notification : item)));
    } catch (failure) {
      setError(failure.message || 'Could not mark notice read.');
    } finally {
      setBusyId('');
    }
  }

  if (loading) return <p role="status">Loading doctor view…</p>;

  return <section className="workspace-stack">
    <header className="page-header">
      <div>
        <h1>Doctor view</h1>
        <p className="page-lead">Demo clinician workspace for appointment requests, shared patient records, and unverified visit notes. Paper prescriptions remain authoritative.</p>
      </div>
      <div className="page-header-actions">
        <button type="button" className="button secondary no-print" onClick={loadOverview}>Refresh</button>
      </div>
    </header>
    {error && <p role="alert" className="inline-error">{error}</p>}
    {feedback && <p role="status" className="inline-notice">{feedback}</p>}

    <div className="doctor-workspace">
      <div className="workspace-stack">
        <section className="surface-panel form-stack" aria-labelledby="doctor-appointments-heading">
          <div className="section-heading">
            <h2 id="doctor-appointments-heading">Appointments</h2>
            <span className="meta-muted tabular-nums">{appointments.length}</span>
          </div>
          {appointments.length === 0 ? <p className="empty-note">No appointment requests are assigned to this demo doctor yet.</p> : (
            <ul className="hairline-list">
              {appointments.map((appt) => {
                const pat = patientMap[appt.patientId];
                const actions = nextAppointmentStatuses(appt.status);
                const isSelected = appt.id === activeAppointment?.id;
                return (
                  <li key={appt.id} className={'inbox-item' + (isSelected ? ' is-selected' : '')}>
                    <div className="section-heading">
                      <strong>{pat?.name || 'Shared demo patient'}</strong>
                      <span className="row-status">{statusLabel(appt.status)}</span>
                    </div>
                    <p className="row-sub tabular-nums">{formatWhen(appt.slotStart)} · {appt.mode === 'video' ? 'Video demo' : 'In person'}</p>
                    {appt.reason && <p className="row-sub">Reason: {appt.reason}</p>}
                    <div className="medicine-actions no-print">
                      <button type="button" className="button secondary" onClick={() => openCase(appt.patientId, appt)}>Open case</button>
                      {actions.map((nextStatus) => (
                        <button
                          key={nextStatus}
                          type="button"
                          className={nextStatus === 'cancelled' ? 'button secondary' : 'button'}
                          disabled={busyId === appt.id}
                          onClick={() => updateStatus(appt.id, nextStatus)}
                        >
                          {nextStatus === 'confirmed' ? 'Confirm' : nextStatus === 'completed' ? 'Complete' : 'Cancel'}
                        </button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="surface-panel form-stack" aria-labelledby="doctor-notices-heading">
          <div className="section-heading">
            <h2 id="doctor-notices-heading">Notifications</h2>
            <span className="meta-muted tabular-nums">{unreadCount} unread</span>
          </div>
          {notifications.length === 0 ? <p className="empty-note">No notifications yet.</p> : (
            <ul className="hairline-list">
              {notifications.map((notice) => (
                <li key={notice.id} className="hairline-row">
                  <div className="row-body">
                    <strong>{notice.title}</strong>
                    <span className="row-sub">{notice.body}</span>
                    <span className="row-sub tabular-nums">{formatWhen(notice.createdAt)}{notice.readAt ? ' · Read' : ' · Unread'}</span>
                  </div>
                  {!notice.readAt && (
                    <button type="button" className="button secondary" disabled={busyId === notice.id} onClick={() => markRead(notice.id)}>Mark read</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface-panel form-stack" aria-labelledby="doctor-patients-heading">
          <div className="section-heading">
            <h2 id="doctor-patients-heading">Shared patients</h2>
            <span className="meta-muted tabular-nums">{filteredPatients.length}</span>
          </div>
          {patients.length > 0 && (
            <input
              type="search"
              className="search-input"
              aria-label="Search shared patients"
              placeholder="Search by name or village…"
              value={patientQuery}
              onChange={(event) => setPatientQuery(event.target.value)}
            />
          )}
          {patients.length === 0 ? <p className="empty-note">No patients are currently shared with this doctor.</p> : filteredPatients.length === 0 ? <p className="empty-note">No matching patients found.</p> : (
            <ul className="hairline-list">
              {filteredPatients.map((pat) => (
                <li key={pat.id}>
                  <button
                    type="button"
                    className={'patient-row-btn' + (selectedPatientId === pat.id ? ' is-selected' : '')}
                    onClick={() => openCase(pat.id, appointments.find((item) => item.patientId === pat.id) || null)}
                  >
                    <strong>{pat.name}</strong>
                    <span className="row-sub tabular-nums">{pat.village} · DOB {pat.dob}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="surface-panel case-sheet" aria-labelledby="doctor-case-heading">
        <h2 id="doctor-case-heading">Case review</h2>
        {!selectedPatientId && <p className="empty-note">Select an appointment or shared patient to review their demo record.</p>}
        {caseLoading && <p className="small" role="status">Loading patient case…</p>}
        {!caseLoading && timeline?.patient && (
          <>
            <div className="case-patient-header">
              <div>
                <h3>{timeline.patient.name}</h3>
                <p className="row-sub tabular-nums">DOB {timeline.patient.dob} · {timeline.patient.village}</p>
              </div>
              <dl className="case-patient-meta">
                <div>
                  <dt>Allergies</dt>
                  <dd>{timeline.patient.allergies?.length ? timeline.patient.allergies.join(', ') : 'None recorded'}</dd>
                </div>
                <div>
                  <dt>Conditions</dt>
                  <dd>{timeline.patient.conditions?.length ? timeline.patient.conditions.join(', ') : 'None recorded'}</dd>
                </div>
              </dl>
            </div>

            <div className="case-section">
              <div className="section-heading">
                <h3>Confirmed prescriptions</h3>
                <span className="meta-muted tabular-nums">{confirmedPrescriptions.length}</span>
              </div>
              {confirmedPrescriptions.length === 0 ? <p className="empty-note">No confirmed prescriptions saved for this patient.</p> : (
                <div className="case-rx-list">
                  {confirmedPrescriptions.map((rx) => (
                    <article key={rx.id} className="case-rx-item">
                      <p className="row-sub tabular-nums">{rx.source} · {formatWhen(rx.createdAt)}</p>
                      {rx.items?.length ? (
                        <ul className="case-med-lines">
                          {rx.items.map((item) => (
                            <li key={item.id}>
                              <strong>{item.brandName || item.rawText}</strong>
                              {item.salts?.length ? ` (${item.salts.map((s) => `${s.salt} ${s.strengthMg} mg`).join(', ')})` : ''}
                              {item.dose ? ` · ${item.dose.perTakeCount} per dose, ${item.dose.timesPerDay}x/day${item.dose.asNeeded ? ' (as needed)' : ''}` : ''}
                            </li>
                          ))}
                        </ul>
                      ) : <p className="small">No medicine lines recorded.</p>}
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="case-section">
              <h3>Demo findings (not verified)</h3>
              <p className="small">Automated checks run on illustrative demo data only. Absence of a flag does not mean a list is verified or free of risk.</p>
              {findingCards.length ? findingCards.map((card) => (
                <article key={card.id} className={`finding-item level-${card.level}`}>
                  <strong className="finding-level">{card.level === 'soon' ? 'Ask soon' : card.level === 'space' ? 'Space them out' : 'Ask a pharmacist'}</strong>
                  <p>{card.text}</p>
                </article>
              )) : <p className="empty-note">No automated demo flags appear in the saved reports. Unchecked items still require manual review.</p>}
            </div>

            <div className="case-section">
              <h3>Visit note</h3>
              <p className="small">Entered during visit, not verified. Never treat this demo note as a prescription.</p>
              {activeAppointment ? (
                <form className="form-stack" onSubmit={saveNote}>
                  <label>
                    Note for appointment ({formatWhen(activeAppointment.slotStart)})
                    <textarea
                      rows={4}
                      maxLength={4000}
                      value={noteDraft}
                      onChange={(event) => setNoteDraft(event.target.value)}
                      placeholder="Write a brief demo visit note…"
                    />
                  </label>
                  <button type="submit" className="button" disabled={busyId === activeAppointment.id}>Save visit note</button>
                </form>
              ) : <p className="small">Open a patient with an assigned appointment to attach a visit note.</p>}
            </div>

            <footer className="case-footer tabular-nums">
              Audit history entries: {timeline.changes?.length || 0} hash-linked record changes stored in receipt order.
            </footer>
          </>
        )}
      </section>
    </div>
  </section>;
}
