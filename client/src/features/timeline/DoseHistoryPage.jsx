/**
 * @file client/src/features/timeline/DoseHistoryPage.jsx - Shows recorded local dose actions.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The history reads saved dose logs for the selected patient. The date range can be changed on the device.
 * @dependsOn patient repositories, dose logs and doseHistory.js
 * @usedBy app/routes.jsx
 * @contract local DoseLog and Prescription
 * @status real
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getSession } from '../../auth/session.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { listDoseLogs } from '../../db/repos/doseLogs.js';
import { groupDoseHistory } from './doseHistory.js';

export function DoseHistoryPage() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [days, setDays] = useState(7);
  const [now] = useState(() => new Date());
  useEffect(() => {
    let active = true;
    async function load() {
      const patientId = await getActivePatientId(await getSession());
      if (!patientId) { if (active) setError('history.noPatient'); return; }
      const [logs, records] = await Promise.all([listDoseLogs(patientId), listPatientPrescriptions(patientId)]);
      if (active) setData({ logs, records });
    }
    load().catch(() => { if (active) setError('history.error'); });
    return () => { active = false; };
  }, []);
  const groups = useMemo(() => data ? groupDoseHistory(data.logs, data.records, now, days) : [], [data, now, days]);
  const status = { taken: 'today.takenStatus', skipped: 'today.skippedStatus', pending: 'history.pending' };
  return <section className="form-stack">
    <h1>{t('history.title')}</h1>
    <p>{t('history.note')}</p>
    <Link className="button secondary" to="/today">{t('nav.today')}</Link>
    {error && <p role="alert">{t(error)}</p>}
    {!data && !error && <p role="status">{t('history.loading')}</p>}
    {data && <>
      <label>{t('history.range')}<select value={days} onChange={(event) => setDays(Number(event.target.value))}>
        <option value={7}>{t('history.week')}</option><option value={30}>{t('history.month')}</option>
      </select></label>
      {!groups.length && <p className="card">{t('history.empty')}</p>}
      {groups.map((group) => <section className="card" key={group.day}>
        <h2>{new Date(group.day).toLocaleDateString(i18n.resolvedLanguage, { dateStyle: 'long' })}</h2>
        <ul>{group.entries.map(({ log, date, name }) => <li key={log.id}>
          {date.toLocaleTimeString(i18n.resolvedLanguage, { hour: 'numeric', minute: '2-digit' })} · {name || t('history.unknown')} · {t(status[log.status])}
        </li>)}</ul>
      </section>)}
    </>}
  </section>;
}
