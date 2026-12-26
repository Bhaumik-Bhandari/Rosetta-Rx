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
  return <details className="dose-actions">
    <summary>{t('today.actions')}</summary>
    <div className="medicine-actions">
      {entry.log?.status !== 'taken' && <button className="button secondary" disabled={busy} onClick={() => run('taken')}>{t('today.taken')}</button>}
      {entry.log?.status !== 'skipped' && <button className="button secondary" disabled={busy} onClick={() => run('skipped')}>{t('today.skip')}</button>}
      {entry.log && <button className="button secondary" disabled={busy} onClick={() => run('undo')}>{t('today.undo')}</button>}
    </div>
  </details>;
}
