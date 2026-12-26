/**
 * @file client/src/app/SyncStatusPage.jsx - Shows the local sync state.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The page summarizes saved changes and lets a person retry the existing sync process.
 * @dependsOn syncStatus.js, syncService.js and patient translations
 * @usedBy app/routes.jsx
 * @contract local sync metadata
 * @status real
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { readSyncStatus } from '../sync/syncStatus.js';
import { syncNow } from '../sync/syncService.js';

export function SyncStatusPage() {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const refresh = useCallback(async () => {
    setOnline(navigator.onLine);
    try { setStatus(await readSyncStatus()); }
    catch { setNotice('syncStatus.readError'); }
  }, []);
  useEffect(() => {
    refresh();
    const events = ['online', 'offline', 'rosetta-sync', 'rosetta-queued'];
    events.forEach((event) => window.addEventListener(event, refresh));
    return () => events.forEach((event) => window.removeEventListener(event, refresh));
  }, [refresh]);
  async function retry() {
    setBusy(true);
    setNotice('');
    try {
      const ok = await syncNow();
      const latest = await readSyncStatus();
      setStatus(latest);
      setNotice(latest.blocked ? 'syncStatus.needsReview' : ok ? 'syncStatus.complete' : 'syncStatus.failed');
      await refresh();
    } catch { setNotice('syncStatus.failed'); }
    finally { setBusy(false); }
  }
  return <section className="card form-stack">
    <h1>{t('syncStatus.title')}</h1>
    <p>{t(online ? 'common.online' : 'common.offline')}</p>
    {status ? <>
      <p>{t('syncStatus.pending', { count: status.pending })}</p>
      {status.blocked > 0 && <p>{t('syncStatus.blocked', { count: status.blocked })}</p>}
      <p>{t('syncStatus.conflicts', { count: status.conflicts })}</p>
      <p>{t('syncStatus.last', { date: status.lastSync ? new Date(status.lastSync).toLocaleString(i18n.resolvedLanguage) : t('syncStatus.never') })}</p>
      {status.attempt && <p>{t('syncStatus.attempt', {
        date: new Date(status.attempt.at).toLocaleString(i18n.resolvedLanguage),
        outcome: t('syncStatus.' + status.attempt.outcome),
      })}</p>}
      {(status.conflicts > 0 || status.blocked > 0) && <Link className="button secondary" to="/conflicts">{t('syncStatus.review')}</Link>}
    </> : <p>{t('syncStatus.loading')}</p>}
    <button className="button" disabled={!online || busy} onClick={retry}>{t(busy ? 'records.syncing' : 'records.sync')}</button>
    {notice && <p role="status">{t(notice)}</p>}
  </section>;
}
