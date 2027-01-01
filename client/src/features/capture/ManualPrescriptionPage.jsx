import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../db/db.js';
import { listDrugs, listInteractions } from '../../db/repos/kb.js';
import { nextDeviceClock } from '../../db/repos/meta.js';
import { getPatient } from '../../db/repos/patients.js';
import { isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { getSession } from '../../auth/session.js';
import { buildSafetyReport } from '../../engine/index.js';
import { makeManualMedicine } from './manualMedicine.js';

export function ManualPrescriptionPage() {
  const { t } = useTranslation();
  const { id: patientId } = useParams();
  const navigate = useNavigate();
  const [drugs, setDrugs] = useState([]);
  const initial = { name: '', frequency: '', ingredient: '', strength: '', units: '1', maxDoses: '', status: '', food: 'any' };
  const [form, setForm] = useState(initial);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => { listDrugs().then(setDrugs).catch(() => setDrugs([])); }, []);
  function addLine(event) {
    event.preventDefault();
    const drug = drugs.find((row) => row.brand.toLowerCase() === form.name.trim().toLowerCase());
    const line = makeManualMedicine({ ...form, drug }, crypto.randomUUID());
    if (!line) { setError('Check the medicine name, frequency and dose fields.'); return; }
    setItems((previous) => [...previous, line]);
    setForm(initial); setError('');
  }
  async function save() {
    try {
      const session = await getSession();
      const patient = await getPatient(patientId);
      const interactions = await listInteractions();
      if (!session || !patient || !items.length || items.some((line) => line.readStatus !== 'confirmed')) throw new Error();
      const now = new Date().toISOString();
      const record = { id: crypto.randomUUID(), patientId, source: 'manual', items, status: 'confirmed',
        createdBy: session.user.id, createdAt: now, version: 1 };
      record.safety = buildSafetyReport([record], patient, { drugs, interactions });
      if (await isLocalFamilyProfile(patientId)) {
        await db.prescriptions.add(record); navigate('/medicines'); return;
      }
      const clock = await nextDeviceClock();
      const change = { id: crypto.randomUUID(), entity: 'prescription', recordId: record.id, field: '*', value: record,
        op: 'create', ...clock, userId: session.user.id, baseVersion: 0, ts: now,
        priority: record.safety.overallSeverity === 'severe' ? 'urgent' : 'normal', synced: false };
      await db.transaction('rw', db.prescriptions, db.changes, async () => {
        await db.prescriptions.add(record); await db.changes.add(change);
      });
      window.dispatchEvent(new window.Event('rosetta-queued'));
      navigate(session.user.role === 'patient' ? '/medicines' : '/patients/' + patientId + '/medicines');
    } catch { setError(t('flow.saveError')); }
  }
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const field = (name, label, type = 'text') => <label>{label}<input name={name} type={type}
    min={type === 'number' ? '0.001' : undefined} step={type === 'number' ? 'any' : undefined}
    value={form[name]} onChange={update} required={['name','frequency','units'].includes(name)}
    list={name === 'name' ? 'demo-drugs' : undefined} /></label>;
  return <section className="form-stack"><h1>{t('flow.manual')}</h1>
    <form className="card form-stack" onSubmit={addLine}>
      {field('name', t('flow.drug'))}
      <datalist id="demo-drugs">{drugs.map((drug) => <option key={drug.drugId} value={drug.brand} />)}</datalist>
      {field('frequency', t('flow.frequency'))}
      {field('units', 'Units per dose', 'number')}
      {field('ingredient', 'Ingredient if unknown (optional)')}
      {field('strength', 'Ingredient strength in mg (optional)', 'number')}
      {field('maxDoses', 'Maximum doses per day for as-needed medicines (optional)', 'number')}
      <label>Food<select name="food" value={form.food} onChange={update}>
        <option value="any">Any / unspecified</option><option value="before">Before</option><option value="after">After</option>
      </select></label>
      <label>Still taking this?<select name="status" value={form.status} onChange={update}>
        <option value="">Choose</option><option value="active">Yes</option><option value="stopped">No</option><option value="unsure">Not sure</option>
      </select></label>
      <button className="button">{t('flow.addLine')}</button>
    </form>
    {items.map((item, index) => <div className="card" key={item.id}>
      {!item.resolvedDrugId && <p>Not checked against a known product.</p>}
      <label><input type="checkbox" checked={item.readStatus === 'confirmed'} onChange={(event) =>
        setItems(items.map((line, i) => i === index ? { ...line, readStatus: event.target.checked ? 'confirmed' : 'pending' } : line))} />
        {t('flow.confirm', { text: item.rawText })} · {item.status}</label>
      <button className="button secondary" onClick={() => setItems(items.filter((_, i) => i !== index))}>{t('flow.remove')}</button>
    </div>)}
    {error && <p role="alert">{error}</p>}
    <button className="button" disabled={!items.length || items.some((line) => line.readStatus !== 'confirmed')} onClick={save}>{t('flow.save')}</button>
  </section>;
}
