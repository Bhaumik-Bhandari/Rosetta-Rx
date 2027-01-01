/**
 * @file client/src/features/booking/BookingPage.jsx - Patient demo doctor discovery and appointment booking screen.
 * @owner A (interim; nextOwner B)
 * @author A (written with AI assistance)
 * @explain Lets patients browse fictional demo doctors, inspect open slots by date, book an appointment (handling 409 double-booking), and see upcoming booked visits as an in-app reminder.
 * @dependsOn apiClient.js, react-i18next
 * @usedBy app/routes.jsx
 * @contract GET /doctors, GET /doctors/:id/slots, GET/POST /appointments
 * @status real
 */
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../services/apiClient.js';

function defaultDate() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString().slice(0, 10);
}

export function BookingPage() {
  const { t } = useTranslation();
  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [slots, setSlots] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [busySlot, setBusySlot] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadBase = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [docRes, apptRes] = await Promise.all([apiRequest('/doctors'), apiRequest('/appointments')]);
      const docList = docRes.doctors || [];
      setDoctors(docList);
      setAppointments(apptRes.appointments || []);
      setDoctorId((current) => current || docList[0]?.id || '');
    } catch (failure) {
      setError(failure.message || t('booking.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { loadBase(); }, [loadBase]);

  const loadSlots = useCallback(async () => {
    if (!doctorId || !date) { setSlots([]); return; }
    setSlotsLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/doctors/${doctorId}/slots?date=${encodeURIComponent(date)}`);
      setSlots(res.slots || []);
    } catch (failure) {
      setSlots([]);
      setError(failure.message || t('booking.slotsError'));
    } finally {
      setSlotsLoading(false);
    }
  }, [doctorId, date, t]);

  useEffect(() => { loadSlots(); }, [loadSlots]);

  async function book(slot) {
    setBusySlot(slot.start);
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          doctorId,
          slotStart: slot.start,
          slotEnd: slot.end,
          mode: slot.mode || 'inperson',
          reason: reason.trim() || undefined,
        }),
      });
      setAppointments((prev) => [...prev, res.appointment]);
      setSlots((prev) => prev.filter((item) => item.start !== slot.start));
      setReason('');
      setFeedback(t('booking.booked'));
    } catch (failure) {
      setError(failure.message || t('booking.bookError'));
    } finally {
      setBusySlot('');
    }
  }

  const upcoming = appointments.filter((item) => item.status === 'requested' || item.status === 'confirmed');
  const doctorName = (id) => doctors.find((d) => d.id === id)?.name || t('booking.demoDoctor');

  if (loading) return <p role="status">{t('booking.loading')}</p>;

  return <section className="workspace-stack">
    <header className="page-header">
      <div>
        <h1>{t('booking.title')}</h1>
        <p className="page-lead">{t('booking.subtitle')}</p>
      </div>
    </header>
    {error && <p role="alert" className="inline-error">{error}</p>}
    {feedback && <p role="status" className="inline-notice">{feedback}</p>}

    {upcoming.length > 0 && (
      <aside className="attention-strip is-teal" role="status">
        <strong>{t('booking.reminderTitle')}</strong>
        <span>{t('booking.reminderBody', { doctor: doctorName(upcoming[0].doctorId), when: new Date(upcoming[0].slotStart).toLocaleString() })}</span>
      </aside>
    )}

    <div className="split-panels">
      <section className="surface-panel form-stack">
        <h2>{t('booking.pickTitle')}</h2>
        <div className="field-grid-2">
          <label>
            {t('booking.chooseDoctor')}
            <select value={doctorId} onChange={(event) => setDoctorId(event.target.value)}>
              {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}
            </select>
          </label>
          <label>
            {t('booking.chooseDate')}
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
        </div>
        <label>
          {t('booking.reason')}
          <input type="text" maxLength={240} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('booking.reasonPlaceholder')} />
        </label>
        <div className="slot-section">
          <h3>{t('booking.openSlots')}</h3>
          {slotsLoading && <p className="small" role="status">{t('booking.loadingSlots')}</p>}
          {!slotsLoading && slots.length === 0 && <p className="empty-note">{t('booking.noSlots')}</p>}
          {!slotsLoading && slots.length > 0 && (
            <div className="slot-grid">
              {slots.map((slot) => (
                <button
                  key={slot.start}
                  type="button"
                  className="slot-btn tabular-nums"
                  disabled={busySlot === slot.start}
                  onClick={() => book(slot)}
                >
                  <strong>{new Date(slot.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                  <span>{t('booking.bookSlot')}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="surface-panel form-stack">
        <h2>{t('booking.myAppointments')}</h2>
        {appointments.length === 0 ? <p className="empty-note">{t('booking.empty')}</p> : (
          <ul className="hairline-list">
            {appointments.map((item) => (
              <li key={item.id} className="hairline-row">
                <div className="row-body">
                  <strong>{doctorName(item.doctorId)}</strong>
                  <span className="row-sub tabular-nums">{new Date(item.slotStart).toLocaleString()}</span>
                  {item.reason && <span className="row-sub">{item.reason}</span>}
                </div>
                <span className="row-status">{item.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  </section>;
}
