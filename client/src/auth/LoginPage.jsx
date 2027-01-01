/** @file client/src/auth/LoginPage.jsx - Signs in demo users and caches their sessions. @owner A @author A (written with ChatGPT during the foundation task) @explain Spatial Blood Lab login screen distributing brand context, floating review notes, sign-in card, quick-fill demo accounts, and a 3-step workflow bar across the viewport while keeping the 3D hero cell clear. @dependsOn apiClient.js, session.js, BloodstreamBackground, React Router @usedBy app/routes.jsx @contract auth API in docs/CONTRACTS.md @status real */
import { useTranslation } from 'react-i18next';
import { LanguagePicker } from '../i18n/LanguagePicker.jsx';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/apiClient.js';
import { saveSession } from './session.js';
import { APP_NAME } from '../../../shared/constants/app.js';
import { DemoBanner } from '../app/DemoBanner.jsx';
import { SyncChip } from '../app/SyncChip.jsx';
import { BloodstreamBackground } from '../features/visuals3d/BloodstreamBackground.tsx';
import './login.css';

const DEMO_ACCOUNTS = [
  { key: 'patient', email: 'patient1@demo.test', labelKey: 'login.demoPatientLabel', descKey: 'login.demoPatientDesc' },
  { key: 'worker', email: 'worker1@demo.test', labelKey: 'login.demoWorkerLabel', descKey: 'login.demoWorkerDesc' },
  { key: 'doctor', email: 'dr.asha@demo.test', labelKey: 'login.demoDoctorLabel', descKey: 'login.demoDoctorDesc' },
  { key: 'supervisor', email: 'supervisor@demo.test', labelKey: 'login.demoSupervisorLabel', descKey: 'login.demoSupervisorDesc' },
];

export function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  function fillDemoAccount(demoEmail) {
    setEmail(demoEmail);
    setPassword('demo1234');
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const session = await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      await saveSession(session);
      const home = session.user.role === 'patient' ? '/today' : session.user.role === 'doctor' ? '/doctor' : session.user.role === 'supervisor' ? '/supervisor' : '/patients';
      const destination = ['doctor', 'supervisor'].includes(session.user.role) ? home : location.state?.from || home;
      navigate(destination, { replace: true });
    } catch (failure) { setError(failure.message || 'Sign in requires a connection.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="login-shell">
      <DemoBanner />
      <BloodstreamBackground />
      <div className="login-scrim" aria-hidden="true" />

      <header className="login-topbar">
        <div className="login-brand">
          <svg className="login-mark" width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <rect x="1" y="1" width="26" height="26" rx="8" fill="rgba(142, 48, 70, 0.28)" stroke="rgba(244, 182, 194, 0.36)" />
            <rect x="6.5" y="10.5" width="15" height="7" rx="3.5" transform="rotate(-35 14 14)" stroke="#f8fafc" strokeWidth="1.6" />
            <line x1="12.2" y1="11.4" x2="15.8" y2="16.6" stroke="#f4a7b5" strokeWidth="1.6" />
          </svg>
          <span className="login-brand-name" translate="no">{APP_NAME}</span>
          <span className="login-meta-sep" aria-hidden="true">·</span>
          <span className="login-brand-tag">{t('login.tagline')}</span>
        </div>

        <div className="login-topbar-meta">
          <span className="login-meta-item">{t('login.navLanguages')}</span>
          <SyncChip />
        </div>
      </header>

      <main className="login-stage">
        <div className="login-left">
          <section className="login-hero" aria-labelledby="login-hero-title">
            <h1 id="login-hero-title" className="login-display">{t('login.heroTitle')}</h1>
            <p className="login-lead">{t('login.heroLead')}</p>

            <dl className="login-facts-bar">
              <div>
                <dt>{t('login.metaLangValue')}</dt>
                <dd>{t('login.metaLangLabel')}</dd>
              </div>
              <div>
                <dt>{t('login.metaCacheValue')}</dt>
                <dd>{t('login.metaCacheLabel')}</dd>
              </div>
            </dl>
          </section>
        </div>

        <div className="login-right">
          <section className="login-card" aria-labelledby="login-card-title">
            <div className="login-card-head">
              <h2 id="login-card-title">{t('login.cardHeading')}</h2>
            </div>
            <p className="login-card-note">{t('login.note')}</p>

            <div className="login-language">
              <LanguagePicker />
            </div>

            <form onSubmit={submit} className="login-form">
              <div className="login-field">
                <label htmlFor="login-email">{t('login.email')}</label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  spellCheck={false}
                  autoComplete="username"
                  placeholder={t('login.emailPlaceholder')}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>

              <div className="login-field">
                <label htmlFor="login-password">{t('login.password')}</label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder={t('login.passwordPlaceholder')}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>

              {error && <p role="alert" aria-live="polite" className="login-error">{error}</p>}

              <button className="login-submit" type="submit" disabled={busy}>
                {t(busy ? 'login.signingIn' : 'login.signIn')}
              </button>
            </form>
          </section>

          <section className="login-demo-panel" aria-labelledby="login-demo-title">
            <div className="login-demo-head">
              <h3 id="login-demo-title">{t('login.demoPanelTitle')}</h3>
              <span>{t('login.demoPasswordNote')}</span>
            </div>
            <div className="login-demo-grid">
              {DEMO_ACCOUNTS.map((account) => {
                const selected = email === account.email;
                return (
                  <button
                    key={account.key}
                    type="button"
                    aria-pressed={selected}
                    title={t(account.descKey)}
                    className={'login-demo-btn' + (selected ? ' is-selected' : '')}
                    onClick={() => fillDemoAccount(account.email)}
                  >
                    <strong>{t(account.labelKey)}</strong>
                    <code>{account.email}</code>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      <div className="login-bottom-band">
        <ol className="login-workflow">
          <li>
            <span className="login-step-num" aria-hidden="true">01</span>
            <div>
              <strong>{t('login.step1Title')}</strong>
              <p>{t('login.step1Body')}</p>
            </div>
          </li>
          <li>
            <span className="login-step-num" aria-hidden="true">02</span>
            <div>
              <strong>{t('login.step2Title')}</strong>
              <p>{t('login.step2Body')}</p>
            </div>
          </li>
          <li>
            <span className="login-step-num" aria-hidden="true">03</span>
            <div>
              <strong>{t('login.step3Title')}</strong>
              <p>{t('login.step3Body')}</p>
            </div>
          </li>
        </ol>
      </div>
    </div>
  );
}
