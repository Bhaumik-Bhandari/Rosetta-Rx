/**
 * @file client/src/features/family/CaregiverPage.jsx - Manages online caregiver views.
 * @explain Patients explicitly consent to a time-limited read-only view for another demo account. Views are fetched online and are never saved to the device database.
 * @dependsOn API client, React Router and patient translations
 * @usedBy app/routes.jsx and FamilyPage.jsx
 * @contract caregiver API in docs/CONTRACTS.md
 * @status real
 */
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../services/apiClient.js';
import { medicineCards } from '../safety/medicineCards.js';

const request = (path, options = {}) => apiRequest(path, { ...options, cache: 'no-store' });

export function CaregiverPage() {
  const { t, i18n } = useTranslation();
  const [shares, setShares] = useState(null);
  const [email, setEmail] = useState('');
  const [expiry, setExpiry] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const refresh = useCallback(async () => {
    try { setShares(await request('/caregiver-shares')); }
    catch { setShares(null); setNotice('caregiver.loadError'); }
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener('online', refresh);
    return () => window.removeEventListener('online', refresh);
  }, [refresh]);

  async function grant(event) {
    event.preventDefault();
    const date = new Date(expiry);
    if (!email.trim() || !consent || !Number.isFinite(date.getTime()) || date <= new Date()) {
      setNotice('caregiver.invalid'); return;
    }
    setBusy(true); setNotice('');
    try {
      await request('/caregiver-shares', { method: 'POST', body: JSON.stringify({ email: email.trim(), expiresAt: date.toISOString(), consent: true }) });
      setEmail(''); setExpiry(''); setConsent(false);
      await refresh();
      setNotice('caregiver.granted');
    } catch { setNotice('caregiver.grantError'); }
    finally { setBusy(false); }
  }
  async function revoke(id) {
    setBusy(true); setNotice('');
    try {
      await request('/caregiver-shares/' + encodeURIComponent(id), { method: 'DELETE' });
      await refresh();
      setNotice('caregiver.revoked');
    } catch { setNotice('caregiver.revokeError'); }
    finally { setBusy(false); }
  }
  function applyExpiryPreset(days) {
    const target = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const local = new Date(target.getTime() - target.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setExpiry(local);
  }
  const dateLabel = (value) => new Date(value).toLocaleString(i18n.resolvedLanguage);
  return <section className="form-stack">
    <h1>{t('caregiver.title')}</h1><p>{t('caregiver.note')}</p>
    {notice && <p role="status">{t(notice)}</p>}
    <form className="card form-stack" onSubmit={grant}>
      <h2>{t('caregiver.grant')}</h2>
      <label>{t('caregiver.email')}<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
      <div className="form-stack">
        <label>{t('caregiver.expiry')}<input type="datetime-local" required value={expiry} onChange={(event) => setExpiry(event.target.value)} /></label>
        <div className="preset-row" role="group" aria-label={t('family.expiryLabel')}>
          {[1, 7, 30].map((days) => (
            <button key={days} type="button" className="button secondary" onClick={() => applyExpiryPreset(days)}>
              {days === 1 ? t('caregiver.presetOneDay') : t('family.expiryDays', { days })}
            </button>
          ))}
        </div>
      </div>
      <label><input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} /> {t('caregiver.consent')}</label>
      <button className="button" disabled={busy || !consent}>{t('caregiver.grant')}</button>
    </form>
    {!shares && <button className="button secondary" onClick={refresh}>{t('caregiver.retry')}</button>}
    <section className="card form-stack"><h2>{t('caregiver.outgoing')}</h2>
      {shares?.outgoing.length ? shares.outgoing.map((share) => <div key={share.id} className="caregiver-share-row">
        <p>{share.recipient} · {dateLabel(share.expiresAt)}</p>
        <button className="button secondary" disabled={busy} onClick={() => revoke(share.id)}>{t('caregiver.revoke')}</button>
      </div>) : <p>{t('caregiver.noOutgoing')}</p>}
    </section>
    <section className="card form-stack"><h2>{t('caregiver.incoming')}</h2>
      {shares?.incoming.length ? shares.incoming.map((share) => <Link key={share.id} to={'/caregiver/' + share.id}>
        {share.patientName} · {dateLabel(share.expiresAt)}
      </Link>) : <p>{t('caregiver.noIncoming')}</p>}
    </section>
    <Link to="/home">{t('notFound.home')}</Link>
  </section>;
}

export function CaregiverView() {
  const { shareId } = useParams();
  const { t, i18n } = useTranslation();
  const [view, setView] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let generation = 0;
    let expiryTimer;
    setView(null); setFailed(false);
    async function refresh() {
      const current = ++generation;
      if (!navigator.onLine) { setView(null); setFailed(true); return; }
      try {
        const result = await request('/caregiver-shares/' + encodeURIComponent(shareId) + '/view', { signal: window.AbortSignal?.timeout?.(8000) });
        if (!active || current !== generation) return;
        const remaining = Date.parse(result.expiresAt) - Date.now();
        if (!Number.isFinite(remaining) || remaining <= 0) throw new Error('Expired');
        window.clearTimeout(expiryTimer);
        expiryTimer = window.setTimeout(() => { setView(null); setFailed(true); refresh(); }, Math.min(remaining, 2147483647));
        setView(result); setFailed(false);
      } catch {
        if (active && current === generation) { setView(null); setFailed(true); }
      }
    }
    function offline() { generation++; setView(null); setFailed(true); }
    function visible() { setView(null); if (!document.hidden) refresh(); }
    refresh();
    const timer = window.setInterval(visible, 15000);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', offline);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', visible);
    return () => {
      active = false; window.clearInterval(timer); window.clearTimeout(expiryTimer);
      window.removeEventListener('online', refresh); window.removeEventListener('offline', offline);
      window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', visible);
    };
  }, [shareId]);
  return <section className="form-stack">
    <h1>{t('caregiver.view')}</h1>
    <p>{t('caregiver.readOnly')}</p>
    {failed && <p role="alert">{t('caregiver.viewError')}</p>}
    {!view && !failed && <p role="status">{t('caregiver.loading')}</p>}
    {view && <>
      <h2>{view.patient.name}</h2>
      <p>{t('caregiver.until', { date: new Date(view.expiresAt).toLocaleString(i18n.resolvedLanguage) })}</p>
      {view.dailySummary && (
        <article className="card form-stack">
          <h3>{t('caregiver.dailySummaryTitle')}</h3>
          <p>{t('caregiver.dailySummaryBody', { notRecorded: view.dailySummary.notRecordedToday, total: view.dailySummary.scheduledToday })}</p>
          <p className="small">{t('caregiver.lastSynced', { date: view.lastSyncedAt ? new Date(view.lastSyncedAt).toLocaleString(i18n.resolvedLanguage) : t('caregiver.neverSynced') })}</p>
        </article>
      )}
      {!view.prescriptions.length && <p>{t('records.empty')}</p>}
      {view.prescriptions.map((record) => <article className="card form-stack" key={record.id}>
        <h3>{t('records.prescription', { date: new Date(record.createdAt).toLocaleDateString(i18n.resolvedLanguage) })}</h3>
        <ul>{record.items.map((item) => <li key={item.id}>{item.brandName || item.rawText}</li>)}</ul>
        {medicineCards([record]).map((card) => <p key={card.id}>{card.text}</p>)}
      </article>)}
    </>}
    <Link to="/caregiver">{t('caregiver.title')}</Link>
  </section>;
}
