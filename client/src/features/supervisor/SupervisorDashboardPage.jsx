/**
 * @file client/src/features/supervisor/SupervisorDashboardPage.jsx - Supervisor summary dashboard for demo record counts and sync status.
 * @owner A
 * @author A (written with AI assistance)
 * @explain Shows aggregate patient, prescription, urgent-flag, and open-conflict counts plus the latest synced change timestamp for supervisor accounts.
 * @dependsOn apiClient.js, react-i18next
 * @usedBy app/routes.jsx
 * @contract GET /api/supervisor/dashboard in docs/CONTRACTS.md
 * @status real
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../services/apiClient.js';

export function SupervisorDashboardPage() {
  const { t } = useTranslation();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSummary(await apiRequest('/supervisor/dashboard'));
    } catch (failure) {
      setError(failure.message || t('supervisor.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <p role="status">{t('supervisor.loading')}</p>;

  return <section className="workspace-stack">
    <header className="page-header">
      <div>
        <h1>{t('supervisor.title')}</h1>
        <p className="page-lead">{t('supervisor.subtitle')}</p>
      </div>
      <div className="page-header-actions">
        <button type="button" className="button secondary" onClick={load}>{t('supervisor.refresh')}</button>
      </div>
    </header>
    {error && <p role="alert" className="inline-error">{error}</p>}

    {summary && (
      <>
        <dl className="kpi-strip">
          <div>
            <dt>{t('supervisor.patients')}</dt>
            <dd className="kpi-num tabular-nums">{summary.patients}</dd>
          </div>
          <div>
            <dt>{t('supervisor.urgent')}</dt>
            <dd className={'kpi-num tabular-nums' + (summary.urgentPrescriptions > 0 ? ' tone-amber' : '')}>{summary.urgentPrescriptions}</dd>
          </div>
          <div>
            <dt>{t('supervisor.conflicts')}</dt>
            <dd className={'kpi-num tabular-nums' + (summary.openConflicts > 0 ? ' tone-rose' : '')}>{summary.openConflicts}</dd>
          </div>
          <div>
            <dt>{t('supervisor.lastSync')}</dt>
            <dd className="kpi-date tabular-nums">{summary.lastSync?.time ? new Date(summary.lastSync.time).toLocaleDateString() : t('supervisor.never')}</dd>
          </div>
        </dl>

        <div className="split-panels">
          <section className="surface-panel">
            <h2>{t('supervisor.urgent')}</h2>
            <p>{t('supervisor.urgentNote')}</p>
            <Link className="text-link" to="/patients">{t('supervisor.openPatients')}</Link>
          </section>
          <section className="surface-panel">
            <h2>{t('supervisor.conflicts')}</h2>
            <p>{summary.lastSync?.deviceId ? t('supervisor.device', { id: summary.lastSync.deviceId }) : t('supervisor.never')}</p>
            <Link className="button secondary" to="/conflicts">{t('supervisor.reviewConflicts')}</Link>
          </section>
        </div>
      </>
    )}
  </section>;
}
