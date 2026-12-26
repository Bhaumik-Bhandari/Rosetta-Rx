/**
 * @file client/src/app/AppBoundary.jsx - Keeps a render failure recoverable.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The fallback offers a page reload. Local records remain in IndexedDB.
 * @dependsOn React and patient translations
 * @usedBy App.jsx
 * @contract none
 * @status real
 */
import { Component } from 'react';
import { useTranslation } from 'react-i18next';

function RecoveryMessage() {
  const { t } = useTranslation();
  return <main className="page"><section className="card form-stack" role="alert">
    <p className="demo-banner">{t('common.banner')}</p>
    <h1>{t('recovery.title')}</h1>
    <p>{t('recovery.help')}</p>
    <button className="button" onClick={() => window.location.reload()}>{t('recovery.reload')}</button>
  </section></main>;
}

export class AppBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? <RecoveryMessage /> : this.props.children;
  }
}
