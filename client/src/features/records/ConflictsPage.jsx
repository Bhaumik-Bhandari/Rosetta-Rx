/**
 * @file client/src/features/records/ConflictsPage.jsx - Resolves patient field conflicts.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain A person chooses a saved value or enters another one. The existing endpoint records the choice, and a new local change carries a custom value.
 * @dependsOn conflict endpoint, patientEdits.js, sync service
 * @usedBy app/routes.jsx and RecordsPage.jsx
 * @contract Conflict and Change
 * @status real
 */
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getSession } from '../../auth/session.js';
import { db } from '../../db/db.js';
import { editableFields, queuePatientFields } from '../../db/repos/patientEdits.js';
import { getPatient } from '../../db/repos/patients.js';
import { apiRequest } from '../../services/apiClient.js';
import { syncNow } from '../../sync/syncService.js';

const display = (value) => typeof value === 'string' ? value : JSON.stringify(value);

export function ConflictsPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [conflicts, setConflicts] = useState([]);
  const [error, setError] = useState('');
  const [custom, setCustom] = useState({});
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    const session = await getSession();
    const patientId = params.get('patientId') || session?.user.patientId;
    const rows = await db.conflicts.filter((row) => row.status === 'open' && (!patientId || row.patientId === patientId || row.recordId === patientId)).toArray();
    const access = await Promise.all(rows.map((row) => getPatient(row.patientId || row.recordId)));
    setConflicts(rows.filter((_, index) => Boolean(access[index])));
  }, [params]);
  useEffect(() => {
    refresh().catch(() => setError('conflicts.error'));
    const update = () => refresh().catch(() => setError('conflicts.error'));
    window.addEventListener('rosetta-sync', update);
    return () => window.removeEventListener('rosetta-sync', update);
  }, [refresh]);

  async function resolve(conflict, candidateIndex, useCustom = false) {
    setBusy(true); setError('');
    try {
      let value;
      if (useCustom) {
        const original = conflict.candidates[0].value;
        value = typeof original === 'string' ? (custom[conflict.id] || '').trim() : JSON.parse(custom[conflict.id] || 'null');
        if (value === null || typeof value !== typeof original || Array.isArray(value) !== Array.isArray(original) || value === '') throw new Error('conflicts.type');
      }
      const session = await getSession();
      if (!session || !navigator.onLine) throw new Error('conflicts.connect');
      const result = await apiRequest('/conflicts/' + encodeURIComponent(conflict.id) + '/resolve', {
        method: 'POST', body: JSON.stringify({ candidateIndex }),
      });
      await db.transaction('rw', db.conflicts, db.changes, async () => {
        await db.conflicts.put(result.conflict);
        for (const candidate of conflict.candidates) {
          const local = await db.changes.get(candidate.changeId);
          if (local && !local.synced) await db.changes.update(local.id, { synced: true });
        }
      });
      const { patient } = await apiRequest('/patients/' + encodeURIComponent(conflict.recordId));
      await db.patients.put(patient);
      if (useCustom && editableFields.includes(conflict.field)) {
        await queuePatientFields(patient, { [conflict.field]: value }, session.user.id);
      }
      await syncNow();
      await refresh();
    } catch (failure) { setError(failure.message?.startsWith('conflicts.') ? failure.message : 'conflicts.error'); }
    finally { setBusy(false); }
  }
  return <section className="form-stack"><h1>{t('conflicts.title')}</h1>
    {error && <p role="alert">{t(error)}</p>}
    {!conflicts.length && <p className="card">{t('conflicts.empty')}</p>}
    {conflicts.map((conflict) => <article className="card form-stack" key={conflict.id}>
      <h2>{conflict.field}</h2>
      {conflict.candidates.map((candidate, index) => <div key={candidate.changeId}>
        <p>{String.fromCharCode(65 + index)} · {display(candidate.value)}</p>
        <button className="button secondary" disabled={busy} onClick={() => resolve(conflict, index)}>{t('conflicts.keep', { letter: String.fromCharCode(65 + index) })}</button>
      </div>)}
      {editableFields.includes(conflict.field) && <form className="form-stack" onSubmit={(event) => { event.preventDefault(); resolve(conflict, 0, true); }}>
        <label>{t('conflicts.custom')}{Array.isArray(conflict.candidates[0].value) ? t('conflicts.list') : ''}
          <input required value={custom[conflict.id] || ''} onChange={(event) => setCustom({ ...custom, [conflict.id]: event.target.value })} /></label>
        <button className="button" disabled={busy}>{t('conflicts.use')}</button>
      </form>}
    </article>)}
  </section>;
}
