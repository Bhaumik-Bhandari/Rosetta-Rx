/**
 * @file client/src/features/safety/MedicinesPage.jsx - Loads the patient's saved medicine reports.
 * @explain The page displays cached records first. A failed online refresh leaves the saved report visible with a retry option.
 * @dependsOn session, prescription and knowledge base repositories, MedicineReport.jsx
 * @usedBy app/routes.jsx
 * @contract Prescription and SafetyReport
 * @status real
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getSession } from '../../auth/session.js';
import { loadKnowledgeBase, listDrugs, listInteractions, listIngredients } from '../../db/repos/kb.js';
import { getPatient, listPatients } from '../../db/repos/patients.js';
import { getActivePatientId, isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { patientReport } from './patientReport.js';
import { listPatientPrescriptions, refreshPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { MedicineStatusControls } from './MedicineStatusControls.jsx';
import { MedicineReport } from './MedicineReport.jsx';
import { refreshMedicineData } from './refreshMedicineData.js';
import { RefillEstimates } from '../reminders/RefillEstimates.jsx';

export function MedicinesPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const session = await getSession();
    const patientId = id || await getActivePatientId(session);
    if (!patientId) { setError('safety.noPatient'); return; }
    const readCache = async () => {
      const [records, drugs, interactions, ingredients, patient] = await Promise.all([
        listPatientPrescriptions(patientId), listDrugs(), listInteractions(), listIngredients(), getPatient(patientId),
      ]);
      setData({ records: records.filter((record) => record.status === 'confirmed'), drugs, interactions, ingredients, patient });
    };
    const refreshRemote = navigator.onLine && !(await isLocalFamilyProfile(patientId))
      ? async () => {
        const [, timelineReady] = await Promise.all([
          listPatients(), refreshPatientPrescriptions(patientId), loadKnowledgeBase(),
        ]);
        return timelineReady;
      } : null;
    const ok = await refreshMedicineData(readCache, refreshRemote);
    setRefreshFailed(!ok);
    setError('');
  }, [id]);

  useEffect(() => {
    load().catch(() => setError('safety.loadError'));
    const reconnect = () => { load().catch(() => setRefreshFailed(true)); };
    window.addEventListener('online', reconnect);
    return () => window.removeEventListener('online', reconnect);
  }, [load]);

  async function retry() {
    setBusy(true);
    try { await load(); } catch { setRefreshFailed(true); }
    finally { setBusy(false); }
  }

  const view = useMemo(() => data ? patientReport(data.records, data.patient, data.drugs, data.interactions, data.ingredients) : null, [data]);
  if (error && !data) return <p role="alert">{t(error)}</p>;
  if (!data) return <p role="status">{t('safety.loading')}</p>;
  return <>
    {refreshFailed && <aside className="card form-stack" role="status">
      <p>{t('safety.refreshFailed')}</p>
      <button className="button secondary" disabled={busy} onClick={retry}>{t('safety.retry')}</button>
    </aside>}
    <MedicineStatusControls records={data.records} patient={data.patient} drugs={data.drugs} interactions={data.interactions} onChange={load} />
    <MedicineReport records={view.records} drugs={data.drugs} report={view.report} />
    {data.patient && <RefillEstimates patientId={data.patient.id} records={data.records} />}
  </>;
}
