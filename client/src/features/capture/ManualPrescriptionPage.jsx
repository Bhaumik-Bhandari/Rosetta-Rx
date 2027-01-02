/**
 * @file client/src/features/capture/ManualPrescriptionPage.jsx - Creates a reviewed demo prescription locally.
 * @explain The form selects only supplied demo rows and asks the user to confirm each line. Saving calculates the local demo report and queues the prescription for sync.
 * @dependsOn knowledge-base repository, engine, Dexie, session service
 * @usedBy app/routes.jsx
 * @contract prescription and change schemas
 * @status real
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../../db/db.js';
import { listDrugs, listInteractions } from '../../db/repos/kb.js';
import { nextDeviceClock } from '../../db/repos/meta.js';
import { getPatient } from '../../db/repos/patients.js';
import { isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { getSession } from '../../auth/session.js';
import { buildSafetyReport } from '../../engine/index.js';
import { Slot } from '../../../../shared/constants/enums.js';
import { makeManualMedicine } from './manualMedicine.js';
import { allowSaveRetry, beginSave } from './saveGuard.js';

export function ManualPrescriptionPage() {
  const { t } = useTranslation();
  const { id: patientId } = useParams();
  const navigate = useNavigate();
  const [drugs, setDrugs] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [patient, setPatient] = useState(null);
  const initial = { name: '', frequency: '', ingredients: [{ name: '', strength: '' }], slots: [], units: '1', maxDoses: '', status: '', food: 'any' };
  const [form, setForm] = useState(initial);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const saving = useRef(false);
  useEffect(() => {
    let active = true;
    Promise.all([listDrugs(), listInteractions(), getPatient(patientId)]).then(([d, i, p]) => {
      if (active) { setDrugs(d); setInteractions(i); setPatient(p); }
    }).catch(() => { if (active) setError('Could not load the local medicine checks.'); });
    return () => { active = false; };
  }, [patientId]);
  const preview = useMemo(() => items.length ? buildSafetyReport([{ items }], patient, { drugs, interactions }) : null,
    [items, patient, drugs, interactions]);
  const knownDrug = drugs.find((row) => [row.brand, ...(row.aliases || [])].some(
    (name) => name.toLowerCase() === form.name.trim().toLowerCase()));
  const asNeeded = /\b(PRN|SOS)\b/i.test(form.frequency);
  function updateIngredient(index, field, value) {
    setForm((previous) => ({ ...previous, ingredients: previous.ingredients.map((row, i) =>
      i === index ? { ...row, [field]: value } : row) }));
  }
  function addLine(event) {
    event.preventDefault();
    const drug = knownDrug;
    const line = makeManualMedicine({ ...form, drug }, crypto.randomUUID());
    if (!line) { setError('Check the medicine name, frequency and dose fields.'); return; }
    setItems((previous) => [...previous, line]);
    setForm(initial); setError('');
  }
  async function save() {
    if (!beginSave(saving)) return;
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
    } catch { allowSaveRetry(saving); setError(t('flow.saveError')); }
  }
  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const field = (name, label, type = 'text') => <label>{label}<input name={name} type={type}
    min={type === 'number' ? '0.001' : undefined} step={type === 'number' ? 'any' : undefined}
    value={form[name]} onChange={update} required={['name','units'].includes(name)}
    list={name === 'name' ? 'demo-drugs' : undefined} /></label>;
  return <section className="form-stack"><h1>{t('flow.manual')}</h1>
    <form className="card form-stack" onSubmit={addLine}>
      {field('name', t('flow.drug'))}
      <datalist id="demo-drugs">{drugs.map((drug) => <option key={drug.drugId} value={drug.brand}
        label={[...(drug.aliases || []), ...drug.salts.map((s) => s.salt)].join(', ')} />)}</datalist>
      {field('frequency', t('flow.frequency'))}
      {field('units', 'Units per dose', 'number')}
      <fieldset><legend>Time slots (or enter a frequency above)</legend>
        {Slot.map((slot) => <label key={slot}><input type="checkbox" disabled={asNeeded}
          checked={!asNeeded && form.slots.includes(slot)} onChange={(event) => {
            const checked = event.target.checked;
            setForm((previous) => ({ ...previous, slots: checked
              ? [...previous.slots, slot] : previous.slots.filter((value) => value !== slot) }));
          }} /> {slot}</label>)}
      </fieldset>
      {asNeeded && field('maxDoses', 'Maximum doses per day (optional)', 'number')}
      {!knownDrug && <fieldset><legend>Ingredients for an unknown medicine (optional)</legend>
        {form.ingredients.map((row, index) => <div key={index}>
          <label>Ingredient name<input value={row.name} onChange={(event) => updateIngredient(index, 'name', event.target.value)} /></label>
          <label>Strength in mg (optional)<input type="number" min="0.001" step="any" value={row.strength}
            onChange={(event) => updateIngredient(index, 'strength', event.target.value)} /></label>
          <button type="button" className="button secondary" onClick={() => setForm((previous) => ({
            ...previous, ingredients: previous.ingredients.filter((_, i) => i !== index) }))}>Remove ingredient</button>
        </div>)}
        <button type="button" className="button secondary" onClick={() => setForm((previous) => ({
          ...previous, ingredients: [...previous.ingredients, { name: '', strength: '' }] }))}>Add ingredient</button>
      </fieldset>}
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
    {preview && <aside className="card form-stack" role="status">
      <strong>{t('cWork.preview')}</strong>
      <p>{t('cWork.previewCounts', { duplicates: preview.duplicates.length, interactions: preview.interactions.length,
        allergies: preview.allergyHits.length, unchecked: preview.unresolved.length })}</p>
      <p>{t('cWork.previewHelp')}</p>
    </aside>}
    {error && <p role="alert">{error}</p>}
    <button className="button" disabled={!items.length || items.some((line) => line.readStatus !== 'confirmed')} onClick={save}>{t('flow.save')}</button>
  </section>;
}
