/**
 * @file client/src/features/records/RecordsPage.jsx - Shows the local patient timeline.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Saved prescriptions can be compared with the previous record. Local changes and open conflicts appear alongside the timeline.
 * @dependsOn patient repositories, session service, sync service and comparePrescriptions.js
 * @usedBy app/routes.jsx
 * @contract Prescription, Change and Conflict
 * @status real
 */
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getSession } from '../../auth/session.js';
import { db } from '../../db/db.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { syncNow } from '../../sync/syncService.js';
import { comparePrescriptions } from './comparePrescriptions.js';
import { verifyHistory } from './verifyHistory.js';

const nameOf = (item) => item.brandName || item.rawText || '';

export function RecordsPage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [compareId, setCompareId] = useState('');
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyState, setVerifyState] = useState(null);
  const refresh = useCallback(async () => {
    const session = await getSession();
    const patientId = id || await getActivePatientId(session);
    if (!patientId) { setError('profile.missing'); return; }
    const [records, changes, conflicts] = await Promise.all([
      listPatientPrescriptions(patientId), db.changes.toArray(),
      db.conflicts.filter((item) => item.patientId === patientId && item.status === 'open').toArray(),
    ]);
    const ids = new Set(records.map((record) => record.id));
    const relevant = changes.filter((change) => change.recordId === patientId || ids.has(change.recordId));
    setData({ patientId, records: records.filter((record) => record.status === 'confirmed').sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), changes: relevant, conflicts });
  }, [id]);
  useEffect(() => {
    refresh().catch(() => setError('records.error'));
    const update = () => refresh().catch(() => setError('records.error'));
    window.addEventListener('rosetta-sync', update);
    return () => window.removeEventListener('rosetta-sync', update);
  }, [refresh]);
  async function retry() {
    setBusy(true);
    const ok = await syncNow();
    await refresh().catch(() => setError('records.error'));
    setError(ok ? '' : 'records.syncError');
    setBusy(false);
  }
  async function verify() {
    setVerifying(true);
    const result = await verifyHistory(data.patientId);
    setVerifyState(result);
    setVerifying(false);
  }
  if (!data) return <p role="status">{t(error || 'records.loading')}</p>;
  const none = t('records.none');
  return <section className="form-stack">
    <h1>{t(id ? 'records.patientTitle' : 'records.title')}</h1>
    {error && <p role="alert">{t(error)}</p>}
    <div className="flex flex-wrap gap-3">
      <Link className="button secondary" to={'/patients/' + data.patientId + '/edit'}>{t('records.edit')}</Link>
      <button className="button secondary" disabled={busy} onClick={retry}>{t(busy ? 'records.syncing' : 'records.sync')}</button>
      <button className="button secondary" disabled={verifying} onClick={verify}>{t(verifying ? 'records.verifying' : 'records.verify')}</button>
      <Link className="button secondary" to={'/conflicts?patientId=' + encodeURIComponent(data.patientId)}>{t('records.conflicts', { count: data.conflicts.length })}</Link>
    </div>
    {verifyState && (
      <p role={verifyState.status === 'valid' ? 'status' : 'alert'}>
        {verifyState.status === 'valid' && t('records.verifyValid', { count: verifyState.checked })}
        {verifyState.status === 'invalid' && t('records.verifyInvalid', { id: verifyState.brokenAt || '—' })}
        {verifyState.status === 'offline' && t('records.verifyOffline')}
        {verifyState.status === 'error' && t('records.verifyError')}
      </p>
    )}
    {!data.records.length && <p className="card">{t('records.empty')}</p>}
    {data.records.map((record, index) => {
      const previous = data.records[index + 1];
      const change = data.changes.find((entry) => entry.recordId === record.id);
      const comparison = comparePrescriptions(previous, record);
      return <article className="card form-stack" key={record.id}>
        <h2>{t('records.prescription', { date: new Date(record.createdAt).toLocaleDateString(i18n.resolvedLanguage) })}</h2>
        {data.conflicts.some((conflict) => conflict.recordId === record.id || conflict.recordId === data.patientId) && <p className="dose-status">{t('records.open')}</p>}
        <p>{t(change && !change.synced ? (change.conflictId ? 'records.review' : 'records.pending') : 'records.saved')}</p>
        <ul>{record.items.map((item) => <li key={item.id}>{nameOf(item)}</li>)}</ul>
        {previous && <button className="button secondary" onClick={() => setCompareId(compareId === record.id ? '' : record.id)}>{t('records.compare')}</button>}
        {compareId === record.id && previous && <div>
          <p>{t('records.added', { items: comparison.added.map(nameOf).join(', ') || none })}</p>
          <p>{t('records.removed', { items: comparison.removed.map(nameOf).join(', ') || none })}</p>
          <p>{t('records.changed', { items: comparison.changed.map((item) => nameOf(item.after)).join(', ') || none })}</p>
        </div>}
        <Link to={'/prescriptions/' + record.id + '/safety'}>{t('records.report')}</Link>
      </article>;
    })}
    <section className="card"><h2>{t('records.changes')}</h2>{data.changes.length ? <ul>{[...data.changes].sort((a, b) => new Date(b.ts) - new Date(a.ts)).map((change) => <li key={change.id}>{change.field} · {new Date(change.ts).toLocaleString(i18n.resolvedLanguage)} · {t(change.synced ? 'records.saved' : 'records.pending')}</li>)}</ul> : <p>{t('records.noChanges')}</p>}</section>
  </section>;
}
