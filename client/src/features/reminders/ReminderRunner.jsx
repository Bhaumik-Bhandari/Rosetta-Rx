/**
 * @file client/src/features/reminders/ReminderRunner.jsx - Checks for due doses while the app is open.
 * @explain The runner shows an in-app reminder on patient screens. Browser delivery remains optional.
 * @dependsOn patient repositories, todaySchedule.js and browserReminders.js
 * @usedBy Layout.jsx
 * @contract DoseLog and SafetyReport
 * @status real
 */
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getPatient } from '../../db/repos/patients.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { listDoseLogs } from '../../db/repos/doseLogs.js';
import { listDrugs, listInteractions, listIngredients } from '../../db/repos/kb.js';
import { patientReport } from '../safety/patientReport.js';
import { buildTodayView } from '../today/todaySchedule.js';
import { inAppReminderEntries, notifyDueEntries } from './browserReminders.js';

export function ReminderRunner({ session }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [reminders, setReminders] = useState([]);
  useEffect(() => {
    if (!session) { setReminders([]); return undefined; }
    let active = true;
    async function check() {
      const patientId = await getActivePatientId(session);
      if (!patientId) return;
      const [patient, records, logs, drugs, interactions, ingredients] = await Promise.all([
        getPatient(patientId), listPatientPrescriptions(patientId), listDoseLogs(patientId),
        listDrugs(), listInteractions(), listIngredients(),
      ]);
      if (!active || !patient) return;
      const report = patientReport(records, patient, drugs, interactions, ingredients);
      const now = new Date();
      const view = buildTodayView(report.records, logs, now);
      setReminders(inAppReminderEntries(view.entries, now).map((entry) => ({
        id: [entry.prescription.id, entry.item.id, entry.scheduled.slot].join(':'),
        name: entry.item.brandName || entry.item.rawText,
      })));
      await notifyDueEntries(view.entries, now, t('today.reminder'));
    }
    const run = () => { check().catch(() => {}); };
    run();
    const timer = window.setInterval(run, 30000);
    window.addEventListener('rosetta-dose', run);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('rosetta-dose', run); };
  }, [session, t, pathname]);
  if (!session || pathname === '/today' || !reminders.length) return null;
  return <aside className="card attention-card" role="status">
    <strong>{t('today.reminder')}</strong>
    {reminders.map((entry) => <p key={entry.id}>{entry.name}</p>)}
    <Link className="button secondary" to="/today">{t('nav.today')}</Link>
  </aside>;
}
