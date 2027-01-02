/**
 * @file client/src/app/SyncChip.jsx - Shows connection and pending changes.
 * @explain The authenticated shell links to sync details. Login shows the same status without a link.
 * @dependsOn Dexie, browser events and React Router
 * @usedBy Layout.jsx and LoginPage.jsx
 * @contract local sync metadata
 * @status real
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { readSyncStatus } from '../sync/syncStatus.js';

export function SyncChip({ link = false }) {
  const { t } = useTranslation();
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(0);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    const refresh = () => readSyncStatus().then((status) => setPending(status.pending)).catch(() => {});
    const events = ['online', 'offline'];
    const changes = ['rosetta-sync', 'rosetta-queued'];
    events.forEach((event) => window.addEventListener(event, update));
    changes.forEach((event) => window.addEventListener(event, refresh));
    refresh();
    const timer = window.setInterval(refresh, 3000);
    return () => {
      events.forEach((event) => window.removeEventListener(event, update));
      changes.forEach((event) => window.removeEventListener(event, refresh));
      window.clearInterval(timer);
    };
  }, []);
  const className = 'sync-chip ' + (online ? 'online' : 'offline');
  const label = (
    <>
      <span className="sync-dot" aria-hidden="true" />
      <span className="tabular-nums">{t(online ? 'common.online' : 'common.offline')} · {t('common.pending', { count: pending })}</span>
    </>
  );
  return link
    ? <Link className={className} to="/sync-status" aria-label={t('syncStatus.title') + ' · ' + (online ? t('common.online') : t('common.offline')) + ' · ' + t('common.pending', { count: pending })}>{label}</Link>
    : <span className={className} aria-live="polite">{label}</span>;
}
