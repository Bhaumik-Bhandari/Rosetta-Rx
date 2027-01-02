/**
 * @file client/src/features/family/FamilyPage.jsx - Manages device-local family profiles, today's "not recorded" summary, and server-backed caregiver invites/withdrawals.
 * @explain Patients can switch between local profiles, review today's unrecorded dose count alongside last sync time, and grant or withdraw caregiver access on the server when online.
 * @dependsOn familyProfiles.js, doseLogs.js, prescriptions.js, syncStatus.js, apiClient.js, session service
 * @usedBy app/routes.jsx
 * @contract Patient fields & F12 FamilyAccess
 * @status real
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QuestionSteps } from '../elderly/QuestionSteps.jsx';
import { getSession } from '../../auth/session.js';
import { apiRequest } from '../../services/apiClient.js';
import { createFamilyProfile, getActivePatientId, listFamilyProfiles, selectFamilyProfile } from '../../db/repos/familyProfiles.js';
import { listDoseLogs } from '../../db/repos/doseLogs.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { readSyncStatus } from '../../sync/syncStatus.js';
import { buildTodayView } from '../today/todaySchedule.js';
import { getSimpleMode, setSimpleMode } from '../elderly/preferences.js';

export function FamilyPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [active, setActive] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', dob: '', village: '' });
  const [summary, setSummary] = useState(null);
  const [grants, setGrants] = useState([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [expiresInDays, setExpiresInDays] = useState(7);
  const [inviteMessage, setInviteMessage] = useState('');
  const [simpleMode, setSimpleModeState] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      const current = await getSession();
      if (!current?.user.patientId) { if (mounted) setError(t('family.patientOnly')); return; }
      const [family, selected, syncInfo] = await Promise.all([
        listFamilyProfiles(current.user.id),
        getActivePatientId(current),
        readSyncStatus(),
      ]);
      const [records, logs] = await Promise.all([
        listPatientPrescriptions(selected),
        listDoseLogs(selected),
      ]);
      const todayRows = buildTodayView(records, logs, new Date());
      const scheduledToday = todayRows.length;
      const recordedToday = todayRows.filter((row) => row.status === 'taken' || row.status === 'skipped').length;
      if (mounted) {
        setSession(current);
        setProfiles(family);
        setActive(selected);
        setSimpleModeState(getSimpleMode(selected));
        setSummary({ scheduledToday, recordedToday, unrecorded: Math.max(0, scheduledToday - recordedToday), lastSync: syncInfo.lastSync });
      }
      try {
        const res = await apiRequest('/family');
        if (mounted) setGrants(res.grants || []);
      } catch {
        // Offline or server unavailable; keep local summary visible.
      }
    }
    load().catch(() => { if (mounted) setError(t('family.error')); });
    return () => { mounted = false; };
  }, [t]);

  async function select(id) {
    try { await selectFamilyProfile(session, id); setActive(id); navigate('/today'); }
    catch { setError(t('family.error')); }
  }

  async function add(event) {
    event.preventDefault();
    try {
      const profile = await createFamilyProfile(session, { ...form, allergies: [], conditions: [] });
      setProfiles([...profiles, profile]); setAdding(false); setForm({ name: '', dob: '', village: '' });
    } catch { setError(t('family.error')); }
  }

  async function invite(event) {
    event.preventDefault();
    setInviteMessage('');
    setError('');
    try {
      const res = await apiRequest('/family', { method: 'POST', body: JSON.stringify({ email: inviteEmail, expiresInDays: Number(expiresInDays) }) });
      setGrants((prev) => [res.grant, ...prev.filter((g) => g.id !== res.grant.id)]);
      setInviteEmail('');
      setInviteMessage(t('family.invited'));
    } catch (failure) {
      setError(failure.message || t('family.inviteError'));
    }
  }

  async function withdraw(grantId) {
    setInviteMessage('');
    setError('');
    try {
      const res = await apiRequest(`/family/${grantId}`, { method: 'DELETE' });
      setGrants((prev) => prev.map((g) => (g.id === grantId ? res.grant : g)));
      setInviteMessage(t('family.withdrawn'));
    } catch (failure) {
      setError(failure.message || t('family.withdrawError'));
    }
  }

  function change(event) { setForm({ ...form, [event.target.name]: event.target.value }); }

  return <section className="workspace-stack">
    <header className="page-header">
      <div>
        <h1>{t('family.title')}</h1>
        <p className="page-lead">{t('family.localNote')}</p>
      </div>
      {active && (
        <div className="page-header-actions">
          <button
            type="button"
            className={simpleMode ? 'button' : 'button secondary'}
            aria-pressed={simpleMode}
            onClick={() => setSimpleModeState(setSimpleMode(!simpleMode, active))}
          >
            {simpleMode ? 'Simple mode: On' : 'Simple mode: Off'}
          </button>
        </div>
      )}
    </header>
    {error && <p role="alert" className="inline-error">{error}</p>}
    {inviteMessage && <p role="status" className="inline-notice">{inviteMessage}</p>}

    {summary && (
      <div className="kpi-strip kpi-strip-2">
        <div>
          <span className="kpi-label">{t('family.dailySummaryTitle')}</span>
          <p className="kpi-inline tabular-nums">
            <span className="kpi-figure">{summary.unrecorded}</span>
            <span className="kpi-denom">/ {summary.scheduledToday}</span>
          </p>
          <p className="small">{t('family.dailySummaryBody', { unrecorded: summary.unrecorded, total: summary.scheduledToday })}</p>
        </div>
        <div>
          <span className="kpi-label">{t('syncStatus.title')}</span>
          <p className="kpi-date tabular-nums">{summary.lastSync ? new Date(summary.lastSync).toLocaleString() : t('syncStatus.never')}</p>
          <p className="small">{t('family.offlineSyncNote', { date: summary.lastSync ? new Date(summary.lastSync).toLocaleString() : t('syncStatus.never') })}</p>
        </div>
      </div>
    )}

    <div className="split-panels">
      {session && (
        <section className="surface-panel form-stack">
          <div className="section-heading">
            <h2>{t('family.profiles')}</h2>
            {!adding && <button className="button" onClick={() => setAdding(true)}>{t('family.add')}</button>}
          </div>
          <ul className="hairline-list">
            <li className="hairline-row">
              <div className="row-body">
                <strong>{t('family.myProfile')}</strong>
                {active === session.user.patientId && <span className="row-sub">{t('family.active')}</span>}
              </div>
              <button className="button secondary" onClick={() => select(session.user.patientId)}>{t('family.open')}</button>
            </li>
            {profiles.map((profile) => (
              <li className="hairline-row" key={profile.id}>
                <div className="row-body">
                  <strong>{profile.name}</strong>
                  {active === profile.id && <span className="row-sub">{t('family.active')}</span>}
                </div>
                <div className="medicine-actions">
                  <button className="button secondary" onClick={() => select(profile.id)}>{t('family.open')}</button>
                  <Link className="button secondary" to={'/patients/' + profile.id + '/edit'}>{t('family.edit')}</Link>
                </div>
              </li>
            ))}
          </ul>

          {adding && (
            <div className="inline-wizard">
              <h3>{t('family.add')}</h3>
              <QuestionSteps questions={[
                <label>{t('family.name')}<input required name="name" value={form.name} onChange={change} /></label>,
                <label>{t('family.dob')}<input required type="date" name="dob" value={form.dob} onChange={change} /></label>,
                <label>{t('family.village')}<input required name="village" value={form.village} onChange={change} /></label>,
              ]} onSubmit={add} submitLabel={t('family.save')} />
              <button type="button" className="button secondary" onClick={() => setAdding(false)}>{t('family.cancel')}</button>
            </div>
          )}
        </section>
      )}

      {session && (
        <section className="surface-panel form-stack">
          <h2>{t('family.shareTitle')}</h2>
          <p className="small">{t('family.shareNote')}</p>
          <form className="form-stack" onSubmit={invite}>
            <label>
              {t('family.inviteEmail')}
              <input type="email" required value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="worker1@demo.test" />
            </label>
            <label>
              {t('family.expiryLabel')}
              <select value={expiresInDays} onChange={(event) => setExpiresInDays(Number(event.target.value))}>
                <option value={7}>{t('family.expiryDays', { days: 7 })}</option>
                <option value={30}>{t('family.expiryDays', { days: 30 })}</option>
                <option value={90}>{t('family.expiryDays', { days: 90 })}</option>
              </select>
            </label>
            <button type="submit" className="button secondary">{t('family.inviteBtn')}</button>
          </form>
          {grants.length > 0 && (
            <ul className="hairline-list">
              {grants.map((grant) => {
                const statusText = grant.withdrawnAt
                  ? t('family.statusWithdrawn')
                  : grant.isExpired
                    ? t('family.statusExpired')
                    : t('family.statusActive');
                return (
                  <li key={grant.id} className="hairline-row">
                    <div className="row-body">
                      <strong>{grant.invitedEmail}</strong>
                      <span className="row-sub">
                        {statusText}
                        {grant.expiresAt ? ` · ${t('family.expiresOn', { date: new Date(grant.expiresAt).toLocaleDateString() })}` : ''}
                      </span>
                    </div>
                    {!grant.withdrawnAt && !grant.isExpired && (
                      <button type="button" className="button secondary" onClick={() => withdraw(grant.id)}>{t('family.withdrawBtn')}</button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  </section>;
}
