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

export function NotFoundPage() {
  const { t } = useTranslation();
  return <section className="card form-stack">
    <h1>{t('notFound.title')}</h1>
    <p>{t('notFound.help')}</p>
    <Link className="button secondary" to="/">{t('notFound.home')}</Link>
  </section>;
}
