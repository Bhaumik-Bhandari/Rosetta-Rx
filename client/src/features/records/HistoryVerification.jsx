/**
 * @file client/src/features/records/HistoryVerification.jsx - Shows history verification results.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The patient can check the server hash chain from Records. Offline and local-only profiles receive a clear explanation.
 * @dependsOn verifyHistory.js and react-i18next
 * @usedBy RecordsPage.jsx
 * @contract audit verification response
 * @status real
 */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { verifyHistory } from './verifyHistory.js';

export function HistoryVerification({ patientId }) {
  const { t } = useTranslation();
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  async function verify() {
    setBusy(true);
    setResult(null);
    try { setResult(await verifyHistory(patientId)); }
    catch { setResult({ state: 'error' }); }
    finally { setBusy(false); }
  }
  return <div className="form-stack">
    <button className="button secondary" disabled={busy || !patientId} onClick={verify}>
      {t(busy ? 'verification.checking' : 'verification.button')}
    </button>
    {result && <p role="status">{t('verification.' + result.state, { count: result.checked })}</p>}
  </div>;
}
