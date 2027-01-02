/**
 * @file client/src/features/today/TodayPage.jsx - Shows today's demo doses and local dose actions.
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
import { loadKnowledgeBase, listDrugs, listInteractions, listIngredients } from '../../db/repos/kb.js';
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
  const [knowledge, setKnowledge] = useState({ drugs: [], interactions: [], ingredients: [] });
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
      const [savedRecords, savedLogs, pending, drugs, interactions, ingredients, syncMeta] = await Promise.all([
        listPatientPrescriptions(currentPatient.id),
        listDoseLogs(currentPatient.id),
        db.changes.filter((change) => change.userId === session.user.id && !change.synced).count(),
        listDrugs(), listInteractions(), listIngredients(), db.meta.get('lastSync:' + session.user.id),
      ]);
      setRecords(savedRecords);
      setLogs(savedLogs);
      setPendingCount(pending);
      setLastSync(syncMeta?.value || '');
      setKnowledge({ drugs, interactions, ingredients });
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

  const combined = useMemo(() => patientReport(records, patient, knowledge.drugs, knowledge.interactions, knowledge.ingredients), [records, patient, knowledge]);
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

  return <section className="today-shell">
    <header className="page-header">
      <div>
        <p className="page-kicker">{t('today.heading')} · <span className="tabular-nums">{now.toLocaleDateString(i18n.resolvedLanguage, { weekday: 'short', month: 'short', day: 'numeric' })}</span></p>
        <h1>{t('today.' + (now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening'), { name: patient.name })}</h1>
      </div>
      <div className="page-header-actions">
        <Link className="button" to="/scan">{t('today.camera')}</Link>
        <Link className="button secondary" to={'/patients/' + patient.id + '/prescription'}>{t('today.type')}</Link>
      </div>
    </header>

    {actionMessage && <p role="status" className="inline-notice">{actionMessage}</p>}

    {(dueReminderEntries(view.entries, now).length > 0 || view.reminders.length > 0) && (
      <aside className="attention-strip" role="status">
        <strong>{t('today.reminder')}</strong>
        <div className="attention-strip-items">
          {dueReminderEntries(view.entries, now).map((entry) => <span key={entry.item.id}>{entry.item.brandName || entry.item.rawText}</span>)}
          {view.reminders.map((entry) => <span key={entry.log.id}>{t('today.moved', { name: entry.item.brandName || entry.item.rawText })}</span>)}
        </div>
      </aside>
    )}

    <div className="today-workspace">
      <div className="workspace-main">
        {view.next ? (
          <article className="surface-panel hero-dose">
            <div className="hero-dose-meta">
              <span className="meta-label">{t('today.next')}</span>
              <span aria-hidden="true">·</span>
              <span className="status-text">{statusLabel(view.next, now, t)}</span>
            </div>
            <div className="hero-dose-row">
              <div>
                <h2>{view.next.item.brandName || view.next.item.rawText}</h2>
                <p className="hero-dose-detail">{doseAmount(view.next.item)}</p>
              </div>
              <time className="hero-dose-time tabular-nums">{view.next.scheduled.time}</time>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="button" onClick={() => saveAction(view.next, 'taken')}>{t('today.taken')}</button>
              <button className="button secondary" onClick={() => saveAction(view.next, 'pending')}>{t('today.later')}</button>
            </div>
          </article>
        ) : (
          <article className="surface-panel">
            <h2>{t('today.none')}</h2>
            <p>{t('today.noneHelp')}</p>
          </article>
        )}

        <section className="surface-panel">
          <div className="section-heading">
            <h2>{t('today.list')}</h2>
            <Link className="text-link" to="/dose-history">{t('history.title')}</Link>
          </div>
          {view.entries.length ? (
            <ul className="hairline-list">
              {view.entries.map((entry) => (
                <li key={[entry.prescription.id, entry.item.id, entry.scheduled.slot, entry.scheduled.time].join('-')} className="hairline-row">
                  <time className="row-time tabular-nums">{entry.scheduled.time}</time>
                  <div className="row-body">
                    <strong>{entry.item.brandName || entry.item.rawText}</strong>
                    <span className="row-sub">{doseAmount(entry.item)}</span>
                  </div>
                  <span className="row-status">{statusLabel(entry, now, t)}</span>
                  <DoseActions entry={entry} onAction={saveAction} />
                </li>
              ))}
            </ul>
          ) : <p>{t('today.empty')}</p>}
          <div className="panel-footer-controls">
            <ReadScheduleControls entries={view.entries} />
          </div>
        </section>
      </div>

      <aside className="workspace-rail">
        {(combined.report?.needsReview || (!combined.report && view.attention)) && (
          <article className="surface-panel rail-attention">
            <h2>{t('today.review')}</h2>
            <p>{t('today.reviewHelp')}</p>
            <Link className="button secondary" to="/medicines">{t('today.why')}</Link>
          </article>
        )}

        <section className="rail-section">
          <h2>{t('today.week')}</h2>
          {view.scheduledCount ? (
            <>
              <div className="kpi-inline tabular-nums">
                <span className="kpi-figure">{view.takenCount}</span>
                <span className="kpi-denom">/ {view.scheduledCount}</span>
              </div>
              <div className="progress-track" aria-hidden="true">
                <div className="progress-fill" style={{ width: `${Math.min(100, Math.round((view.takenCount / Math.max(view.scheduledCount, 1)) * 100))}%` }} />
              </div>
              <p className="small">{t('today.weekCount', { taken: view.takenCount, total: view.scheduledCount })}</p>
            </>
          ) : <p className="small">{t('today.weekEmpty')}</p>}
        </section>

        <section className="rail-section">
          <h2>{t('today.add')}</h2>
          <p className="small">{t('today.addHelp')}</p>
          <div className="rail-links">
            <Link to="/bag-check">{t('nav.bagCheck')}</Link>
            <Link to="/medicines">{t('nav.medicines')}</Link>
            <Link to="/card">{t('nav.card')}</Link>
          </div>
        </section>

        <section className="rail-section rail-meta">
          <h2>{t('today.saved')}</h2>
          <p className="small">{t('today.savedHelp')}</p>
          <dl className="meta-pairs">
            <div>
              <dt>{t('today.last')}</dt>
              <dd className="tabular-nums">{lastSync ? new Date(lastSync).toLocaleString(i18n.resolvedLanguage) : t('today.unavailable')}</dd>
            </div>
            <div>
              <dt>{t('syncStatus.title')}</dt>
              <dd className="tabular-nums">{t('today.pending', { count: pendingCount })}</dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  </section>;
}
