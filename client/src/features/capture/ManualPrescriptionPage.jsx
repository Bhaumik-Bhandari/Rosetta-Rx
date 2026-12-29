/**
 * @file client/src/features/capture/ManualPrescriptionPage.jsx - Creates a reviewed demo prescription locally.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain The form selects only supplied demo rows and asks the user to confirm each line. Saving calculates the local demo report and queues the prescription for sync.
 * @dependsOn knowledge-base repository, engine, Dexie, session service
 * @usedBy app/routes.jsx
 * @contract prescription and change schemas
 * @status real
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QuestionSteps } from '../elderly/QuestionSteps.jsx';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../db/db.js';
import { listDrugs, listInteractions } from '../../db/repos/kb.js';
import { nextDeviceClock } from '../../db/repos/meta.js';
import { getPatient } from '../../db/repos/patients.js';
import { isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { getSession } from '../../auth/session.js';
import { buildSafetyReport, parseFrequency } from '../../engine/index.js';
import { prescriptionPriority } from '../../sync/priority.js';

export function ManualPrescriptionPage() {
  const { t } = useTranslation();
  const { id: patientId } = useParams();
  const navigate = useNavigate();
  const [drugs, setDrugs] = useState([]);
  const [drugId, setDrugId] = useState('');
  const [drugQuery, setDrugQuery] = useState('');
  const [frequency, setFrequency] = useState('');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { listDrugs().then(setDrugs); }, []);

  function addLine(event) {
    event.preventDefault();
    const drug = drugs.find((row) => row.drugId === drugId);
    const parsed = parseFrequency(frequency);
    if (!drug || !parsed) { setError('flow.choose'); return; }
    setItems([...items, {
      id: crypto.randomUUID(), rawText: `${drug.brand} ${frequency}`, resolvedDrugId: drug.drugId,
      brandName: drug.brand, salts: drug.salts,
      dose: { perTakeCount: parsed.perTakeCount, timesPerDay: parsed.timesPerDay, pattern: parsed.slots, asNeeded: parsed.asNeeded, ...(parsed.durationDays ? { durationDays: parsed.durationDays } : {}) },
      readConfidence: 1, candidates: [{ drugId: drug.drugId, label: drug.brand, score: 1 }], readStatus: 'pending',
    }]);
    setDrugId(''); setDrugQuery(''); setFrequency(''); setError('');
  }

  async function save() {
    try {
      const session = await getSession();
      const patient = await getPatient(patientId);
      const interactions = await listInteractions();
      if (!session || !patient) throw new Error('Patient or session unavailable.');
      const now = new Date().toISOString();
      const record = { id: crypto.randomUUID(), patientId, source: 'manual', items, status: 'confirmed', createdBy: session.user.id, createdAt: now, version: 1 };
      record.safety = buildSafetyReport([record], patient, { drugs, interactions });
      if (await isLocalFamilyProfile(patientId)) {
        await db.prescriptions.add(record);
        navigate('/medicines');
        return;
      }
      const clock = await nextDeviceClock();
      const change = { id: crypto.randomUUID(), entity: 'prescription', recordId: record.id, field: '*', value: record, op: 'create', ...clock, userId: session.user.id, baseVersion: 0, ts: now, priority: prescriptionPriority(record), synced: false };
      await db.transaction('rw', db.prescriptions, db.changes, async () => { await db.prescriptions.add(record); await db.changes.add(change); });
      window.dispatchEvent(new window.Event('rosetta-queued'));
      navigate(session.user.role === 'patient' ? '/medicines' : '/patients/' + patientId + '/medicines');
    } catch (failure) { setError('flow.saveError'); }
  }

  const questions = [
    <><label>{t('flow.drug')}<input required list="demo-drugs" value={drugQuery} placeholder={t('flow.drugPlaceholder')} onChange={(event) => {
      const query = event.target.value;
      setDrugQuery(query);
      setDrugId(drugs.find((drug) => drug.brand.toLowerCase() === query.trim().toLowerCase())?.drugId || '');
    }} /></label><datalist id="demo-drugs">{drugs.map((drug) => <option key={drug.drugId} value={drug.brand} />)}</datalist></>,
    <label>{t('flow.frequency')}<input required value={frequency} onChange={(event) => setFrequency(event.target.value)} placeholder={t('flow.frequencyExample')} /></label>,
  ];
  return <section className="form-stack"><h1>{t('flow.manual')}</h1>
    <div className="card"><QuestionSteps questions={questions} onSubmit={addLine} submitLabel={t('flow.addLine')} /></div>
    {items.map((item, index) => <div className="card" key={item.id}>
      <label><input type="checkbox" checked={item.readStatus === 'confirmed'} onChange={(event) => setItems(items.map((line, i) => i === index ? { ...line, readStatus: event.target.checked ? 'confirmed' : 'pending' } : line))} /> {t('flow.confirm', { text: item.rawText })}</label>
      <button className="button secondary" onClick={() => setItems(items.filter((_, i) => i !== index))}>{t('flow.remove')}</button>
    </div>)}
    {error && <p role="alert" className="error">{t(error)}</p>}
    <button className="button" disabled={!items.length || items.some((item) => item.readStatus !== 'confirmed')} onClick={save}>{t('flow.save')}</button>
  </section>;
}
