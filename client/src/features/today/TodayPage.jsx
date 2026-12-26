/**
 * @file client/src/features/today/TodayPage.jsx - Shows today's demo doses and local dose actions.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This screen combines saved schedules with device-local dose logs. The patient timeline is cached when connected so the screen can open offline.
 * @dependsOn patient and prescription repositories, dose log repository, session service, todaySchedule.js
 * @usedBy client/src/app/routes.jsx
 * @contract DoseLog in docs/CONTRACTS.md and SafetyReport.schedule
 * @status real
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ReadScheduleControls } from '../elderly/ReadScheduleControls.jsx';
import { dueReminderEntries } from '../reminders/browserReminders.js';
import i18n from '../../i18n/index.js';
import { getSession } from '../../auth/session.js';
import { db } from '../../db/db.js';
import { getPatient, listPatients } from '../../db/repos/patients.js';
import { getActivePatientId, isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { listPatientPrescriptions, refreshPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { listDoseLogs, saveDoseLog, removeDoseLog } from '../../db/repos/doseLogs.js';
import { DoseActions } from './DoseActions.jsx';
import { buildTodayView, doseStatus } from './todaySchedule.js';
import { loadKnowledgeBase, listDrugs, listInteractions } from '../../db/repos/kb.js';
import { patientReport } from '../safety/patientReport.js';

function doseAmount(item) {
  const count = item.dose?.perTakeCount;
  return Number.isFinite(count) ? i18n.t('today.amount', { count }) : i18n.t('today.amountUnknown');
}

function statusLabel(entry, now, t) {
  const keys = { Taken: 'takenStatus', Skipped: 'skippedStatus', Missed: 'missedStatus', 'Due soon': 'dueStatus', Later: 'laterStatus' };
  return t('today.' + keys[doseStatus(entry, now)]);
}

export function TodayPage() {
  const { t, i18n } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [patient, setPatient] = useState(null);
  const [records, setRecords] = useState([]);
  const [logs, setLogs] = useState([]);
  const [knowledge, setKnowledge] = useState({ drugs: [], interactions: [] });
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSync, setLastSync] = useState('');
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [now, setNow] = useState(() => new Date());

  const refresh = useCallback(async () => {
    try {
      const session = await getSession();
      if (!session) { setError(t('today.signIn')); return; }
      const currentPatient = await getPatient(await getActivePatientId(session));
      setPatient(currentPatient || null);
      if (!currentPatient) return;
      const [savedRecords, savedLogs, pending, drugs, interactions, syncMeta] = await Promise.all([
        listPatientPrescriptions(currentPatient.id),
        listDoseLogs(currentPatient.id),
        db.changes.filter((change) => !change.synced).count(),
        listDrugs(), listInteractions(), db.meta.get('lastSync'),
      ]);
      setRecords(savedRecords);
      setLogs(savedLogs);
      setPendingCount(pending);
      setLastSync(syncMeta?.value || '');
      setKnowledge({ drugs, interactions });
      setError('');
    } catch {
      setError(t('today.loadError'));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      await refresh();
      const session = await getSession();
      const patientId = await getActivePatientId(session);
      if (navigator.onLine && patientId && !(await isLocalFamilyProfile(patientId))) {
        await Promise.all([listPatients(), refreshPatientPrescriptions(patientId), loadKnowledgeBase().catch(() => {})]);
        if (active) await refresh();
      }
    }
    load().catch(() => {});
    const update = () => { setNow(new Date()); };
    const reconnect = () => { load().catch(() => {}); };
    const timer = window.setInterval(update, 30000);
    window.addEventListener('online', reconnect);
    const synced = () => { refresh().catch(() => {}); };
    window.addEventListener('rosetta-sync', synced);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('online', reconnect); window.removeEventListener('rosetta-sync', synced); };
  }, [refresh]);

  const combined = useMemo(() => patientReport(records, patient, knowledge.drugs, knowledge.interactions), [records, patient, knowledge]);
  const view = useMemo(() => buildTodayView(combined.records, logs, now), [combined, logs, now]);
  async function saveAction(entry, status) {
    try {
      if (status === 'undo') {
        if (entry.log?.id) await removeDoseLog(entry.log.id);
        window.dispatchEvent(new window.Event('rosetta-dose'));
        setActionMessage(t('today.actionUndo'));
        await refresh();
        return;
      }
      const stamp = new Date().toISOString();
      await saveDoseLog({
        id: entry.log?.id, patientId: patient.id, prescriptionId: entry.prescription.id,
        itemId: entry.item.id, slot: entry.scheduled.slot, scheduledFor: entry.due.toISOString(),
        ...(status === 'taken' ? { takenAt: stamp } : status === 'pending' ? { remindAt: new Date(Date.now() + 15 * 60000).toISOString() } : {}),
        status,
      });
      window.dispatchEvent(new window.Event('rosetta-dose'));
      setActionMessage(t(status === 'taken' ? 'today.actionTaken' : status === 'skipped' ? 'today.actionSkipped' : 'today.actionLater'));
      await refresh();
    } catch {
      setActionMessage(t('today.actionError'));
    }
  }

  if (loading) return <p>{t('today.loading')}</p>;
  if (error) return <section className="card"><h1>{t('today.list')}</h1><p role="alert">{error}</p></section>;
  if (!patient) return <section className="card"><h1>{t('today.list')}</h1><p>{t('today.noPatient')}</p></section>;

  return <section className="form-stack today-page">
    <div><p className="small">{t('today.heading')}</p><h1>{t('today.' + (now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening'), { name: patient.name })}</h1></div>
    <p role="status">{actionMessage}</p>
    {dueReminderEntries(view.entries, now).length > 0 && <aside className="card attention-card" role="status">
      <strong>{t('today.reminder')}</strong>
      {dueReminderEntries(view.entries, now).map((entry) => <p key={entry.item.id}>{entry.item.brandName || entry.item.rawText}</p>)}
    </aside>}
    {view.reminders.length > 0 && <aside className="card attention-card" role="status"><strong>{t('today.reminder')}</strong>
      {view.reminders.map((entry) => <p key={entry.log.id}>{t('today.moved', { name: entry.item.brandName || entry.item.rawText })}</p>)}
    </aside>}
    {view.next ? <article className="card next-dose"><p className="small">{t('today.next')} · {statusLabel(view.next, now, t)}</p>
      <h2>{view.next.item.brandName || view.next.item.rawText}</h2>
      <p>{view.next.scheduled.time} · {doseAmount(view.next.item)}</p>
      <div className="flex flex-wrap gap-3"><button className="button" onClick={() => saveAction(view.next, 'taken')}>{t('today.taken')}</button><button className="button secondary" onClick={() => saveAction(view.next, 'pending')}>{t('today.later')}</button></div>
    </article> : <article className="card"><h2>{t('today.none')}</h2><p>{t('today.noneHelp')}</p></article>}
    {(combined.report?.needsReview || (!combined.report && view.attention)) && <article className="card attention-card"><h2>{t('today.review')}</h2><p>{t('today.reviewHelp')}</p><Link className="button secondary" to="/medicines">{t('today.why')}</Link></article>}
    <section className="card"><h2>{t('today.list')}</h2>
      {view.entries.length ? <ul className="dose-list">{view.entries.map((entry) => <li key={[entry.prescription.id, entry.item.id, entry.scheduled.slot, entry.scheduled.time].join('-')}><div><strong>{entry.scheduled.time} · {entry.item.brandName || entry.item.rawText}</strong><span>{doseAmount(entry.item)}</span></div><span className="dose-status">{statusLabel(entry, now, t)}</span><DoseActions entry={entry} onAction={saveAction} /></li>)}</ul> : <p>{t('today.empty')}</p>}
      <ReadScheduleControls entries={view.entries} />
      <Link className="button secondary" to="/dose-history">{t('history.title')}</Link>
    </section>
    <section className="card"><h2>{t('today.add')}</h2><p>{t('today.addHelp')}</p><div className="flex flex-wrap gap-3"><Link className="button" to="/scan">{t('today.camera')}</Link><Link className="button secondary" to={'/patients/' + patient.id + '/prescription'}>{t('today.type')}</Link></div></section>
    <section className="card"><h2>{t('today.week')}</h2><p>{view.scheduledCount ? t('today.weekCount', { taken: view.takenCount, total: view.scheduledCount }) : t('today.weekEmpty')}</p></section>
    <section className="card"><h2>{t('today.saved')}</h2><p>{t('today.savedHelp')} {t('today.last')}: {lastSync ? new Date(lastSync).toLocaleString(i18n.resolvedLanguage) : t('today.unavailable')}.</p><p>{t('today.pending', { count: pendingCount })}</p></section>
  </section>;
}
