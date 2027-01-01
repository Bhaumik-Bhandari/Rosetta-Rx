/**
 * @file client/src/app/NotFoundPage.jsx - Handles unknown application routes.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain An unknown link offers a route back to the signed-in home page.
 * @dependsOn React Router and patient translations
 * @usedBy app/routes.jsx
 * @contract none
 * @status real
 */
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

function InfoIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></svg>;
}

export function NotFoundPage() {
  const { t } = useTranslation();
  return <section className="rx-panel">
    <span className="rx-status-badge"><InfoIcon /><span>404</span></span>
    <h1>{t('notFound.title')}</h1>
    <p>{t('notFound.help')}</p>
    <div className="rx-actions"><Link className="button secondary" to="/">{t('notFound.home')}</Link></div>
  </section>;
}
