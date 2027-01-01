/**
 * @file client/src/features/elderly/PrivacyPanel.jsx - Consent management, access logs, and account deletion UI.
 * @owner A
 * @author A (written with AI assistance)
 * @explain Lets signed-in users review/change consent choices, inspect recent scrubbed access logs, and permanently delete their account and local device data after typing DELETE and entering their password.
 * @dependsOn apiClient.js, db.js, session.js, React Router
 * @usedBy SettingsPage.jsx
 * @contract Agent Guide F15
 * @status real
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../services/apiClient.js';
import { clearSession, getSession } from '../../auth/session.js';
import { db } from '../../db/db.js';
import { clearSimpleModeForPatient } from './preferences.js';

const PURPOSE_KEYS = ['data_storage', 'ai_reading', 'doctor_sharing', 'caregiver_access', 'reminders'];

function formatActionLabel(action, t) {
  const known = ['view_patient', 'view_timeline', 'audit_verify', 'consent_granted', 'consent_withdrawn', 'family_invite', 'family_revoke', 'account_deleted'];
  return known.includes(action) ? t(`privacy.action_${action}`) : action;
}

export function PrivacyPanel() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [consents, setConsents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [onlineError, setOnlineError] = useState('');
  const [notice, setNotice] = useState('');
  const [showDelete, setShowDelete] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function refresh() {
    try {
      const [consentRes, logRes] = await Promise.all([
        apiRequest('/privacy/consents'),
        apiRequest('/privacy/access-logs?limit=15'),
      ]);
      setConsents(consentRes.consents || []);
      setLogs(logRes.logs || []);
      setOnlineError('');
    } catch {
      setOnlineError(t('privacy.offlineNote'));
    }
  }

  useEffect(() => {
    refresh().catch(() => {});
  }, []);

  async function toggleConsent(purpose, granted) {
    setNotice('');
    setOnlineError('');
    try {
      const res = await apiRequest('/privacy/consents', {
        method: 'POST',
        body: JSON.stringify({ purpose, granted }),
      });
      setConsents((prev) => prev.map((entry) => (entry.purpose === purpose ? res.consent : entry)));
      setNotice(t(granted ? 'privacy.consentSavedOn' : 'privacy.consentSavedOff'));
      const logRes = await apiRequest('/privacy/access-logs?limit=15');
      setLogs(logRes.logs || []);
    } catch (failure) {
      setOnlineError(failure.message || t('privacy.offlineNote'));
    }
  }

  async function deleteAccount(event) {
    event.preventDefault();
    setDeleteError('');
    setDeleting(true);
    try {
      const session = await getSession();
      const localProfiles = await db.family_profiles.toArray().catch(() => []);
      await apiRequest('/privacy/account', {
        method: 'DELETE',
        body: JSON.stringify({ confirm: confirmText.trim(), password }),
      });
      if (session?.user?.patientId) clearSimpleModeForPatient(session.user.patientId);
      localProfiles.forEach((profile) => clearSimpleModeForPatient(profile.id));
      await Promise.allSettled([
        db.patients.clear(),
        db.prescriptions.clear(),
        db.images.clear(),
        db.changes.clear(),
        db.conflicts.clear(),
        db.appointments.clear(),
        db.notifications.clear(),
        db.dose_logs.clear(),
        db.family_profiles.clear(),
        db.meta.clear(),
      ]);
      try {
        window.localStorage.removeItem('rosetta_bag_check_v1');
        window.localStorage.removeItem('simpleMode');
      } catch { /* ignore storage cleanup errors */ }
      await clearSession();
      navigate('/login', { replace: true });
    } catch (failure) {
      setDeleteError(failure.message || t('privacy.deleteError'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="privacy-stack">
      <section className="surface-panel panel-fill">
        <div className="section-heading">
          <div>
            <h2>{t('privacy.consentsTitle')}</h2>
            <p className="small">{t('privacy.consentsHelp')}</p>
          </div>
        </div>
        {onlineError && <p role="status" className="inline-error">{onlineError}</p>}
        {notice && <p role="status" className="inline-notice">{notice}</p>}
        <div className="consent-grid">
          {PURPOSE_KEYS.map((purpose) => {
            const entry = consents.find((item) => item.purpose === purpose);
            const checked = Boolean(entry?.granted);
            return (
              <label key={purpose} className="check-card">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => toggleConsent(purpose, event.target.checked)}
                />
                <span>{t(`privacy.purpose_${purpose}`)}</span>
              </label>
            );
          })}
        </div>
      </section>

      <div className="split-panels">
        <section className="surface-panel panel-fill">
          <div className="section-heading">
            <h2>{t('privacy.logsTitle')}</h2>
            <button type="button" className="button secondary" onClick={() => refresh()}>{t('privacy.refreshBtn')}</button>
          </div>
          {logs.length ? (
            <ul className="hairline-list access-log-list">
              {logs.map((log) => (
                <li key={log.id} className="hairline-row">
                  <div className="row-body">
                    <strong>{formatActionLabel(log.action, t)}</strong>
                    <span className="row-sub">{log.actorRole}{log.detail ? ` · ${log.detail}` : ''}</span>
                  </div>
                  <span className="meta-muted tabular-nums">{new Date(log.createdAt).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          ) : <p className="empty-note">{t('privacy.logsEmpty')}</p>}
        </section>

        <section className="surface-panel panel-fill">
          <div>
            <h2>{t('privacy.deleteTitle')}</h2>
            <p className="small">{t('privacy.deleteHelp')}</p>
          </div>
          {!showDelete ? (
            <div className="panel-actions">
              <button type="button" className="button secondary" onClick={() => setShowDelete(true)}>
                {t('privacy.deleteOpenBtn')}
              </button>
            </div>
          ) : (
            <form className="form-stack" onSubmit={deleteAccount}>
              <label>
                <span>{t('privacy.deleteConfirmLabel')}</span>
                <input
                  type="text"
                  required
                  autoComplete="off"
                  placeholder="DELETE"
                  value={confirmText}
                  onChange={(event) => setConfirmText(event.target.value)}
                />
              </label>
              <label>
                <span>{t('privacy.deletePasswordLabel')}</span>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              {deleteError && <p role="alert" className="inline-error">{deleteError}</p>}
              <div className="medicine-actions">
                <button type="submit" className="button" disabled={deleting || confirmText.trim() !== 'DELETE'}>
                  {t(deleting ? 'privacy.deleting' : 'privacy.deleteSubmitBtn')}
                </button>
                <button type="button" className="button secondary" onClick={() => { setShowDelete(false); setConfirmText(''); setPassword(''); setDeleteError(''); }}>
                  {t('family.cancel')}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
