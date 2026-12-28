/** @file client/src/auth/LoginPage.jsx - Signs in demo users and caches their sessions. @owner A @author A (written with ChatGPT during the foundation task) @explain The form sends credentials to the server once, then saves the returned token and expiry in IndexedDB for offline use. Demo accounts are listed in the setup guide. @dependsOn apiClient.js, session.js, React Router @usedBy app/routes.jsx @contract auth API in docs/CONTRACTS.md @status real */
import { useTranslation } from 'react-i18next';
import { LanguagePicker } from '../i18n/LanguagePicker.jsx';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/apiClient.js';
import { saveSession } from './session.js';
import { APP_NAME } from '../../../shared/constants/app.js';
import { DemoBanner } from '../app/DemoBanner.jsx';
import { SyncChip } from '../app/SyncChip.jsx';

export function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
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
  return <div><DemoBanner /><main className="login-scene">
    <section className="login-story" aria-label="Rosetta Rx introduction">
      <div className="login-orbit" aria-hidden="true">
        <span /><span /><span />
        <i className="login-rbc login-rbc-one" /><b className="login-rbc login-rbc-two" /><em className="login-rbc login-rbc-three" />
      </div>
      <p className="login-kicker">CARE THAT STAYS WITH YOU</p>
      <h2>Keep your medicines<br />in clear view.</h2>
      <p className="login-story-copy">Your saved schedule and records, ready when you need them.</p>
      <p className="login-demo-note">Demo data. Confirm medicine information with a doctor or pharmacist.</p>
    </section>
    <section className="login-card" aria-labelledby="login-title">
      <div className="login-heading"><div><p className="login-eyebrow">Welcome back</p><h1 id="login-title">{APP_NAME}</h1></div><SyncChip /></div>
      <p className="login-tagline">{t('login.tagline')}</p>
      <LanguagePicker />
      <p className="login-note">{t('login.note')}</p>
      <form onSubmit={submit} className="form-stack">
        <label>{t('login.email')}<input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>{t('login.password')}<input type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
        {error && <p role="alert" className="error">{error}</p>}
        <button className="button" disabled={busy}>{t(busy ? 'login.signingIn' : 'login.signIn')}</button>
      </form>
    </section>
  </main></div>;
}
