/**
 * @file client/src/features/today/DoseActions.jsx - Records local schedule actions.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Each scheduled row offers local recording and an undo for a saved action.
 * @dependsOn react-i18next
 * @usedBy TodayPage.jsx
 * @contract DoseLog
 * @status real
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

export function DoseActions({ entry, onAction }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  async function run(status) {
    setBusy(true);
    try { await onAction(entry, status); }
    finally { setBusy(false); }
  }
  return <details className="rx-dose-actions">
    <summary><span>{t('today.actions')}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg></summary>
    <div className="rx-dose-actions-body">
      {entry.log?.status !== 'taken' && <button type="button" className="button secondary" disabled={busy} onClick={() => run('taken')}>{t('today.taken')}</button>}
      {entry.log?.status !== 'skipped' && <button type="button" className="button secondary" disabled={busy} onClick={() => run('skipped')}>{t('today.skip')}</button>}
      {entry.log && <button type="button" className="button secondary" disabled={busy} onClick={() => run('undo')}>{t('today.undo')}</button>}
    </div>
  </details>;
}
