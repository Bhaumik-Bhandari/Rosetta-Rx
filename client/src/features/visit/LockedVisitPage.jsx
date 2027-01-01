import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { makeManualMedicine } from '../capture/manualMedicine.js';
import { buildSafetyReport } from '../../engine/index.js';
import { db } from '../../db/db.js';
import { VisitSummary } from './VisitSummary.jsx';
import { getVisitLock, unlockVisit } from './visitLock.js';
import { loadVisitData, newWarnings, proposedItems, saveConfirmedVisit, warningReport } from './visitData.js';
import { medicineCards } from '../safety/medicineCards.js';
import './visit.css';

function MedicineEditor({ drugs, onSave }) {
  const listId = useId();
  const [name, setName] = useState('');
  const [frequency, setFrequency] = useState('');
  const [units, setUnits] = useState('');
  const [salt, setSalt] = useState('');
  const [strength, setStrength] = useState('');
  const [error, setError] = useState('');
  function useMedicine() {
    const drug = drugs.find((d) => [d.brand, ...(d.aliases || [])].some((n) => n.toLowerCase() === name.trim().toLowerCase()));
    const item = makeManualMedicine({ name, frequency, units, drug, ingredient: salt, strength,
      status: 'active', food: 'any' }, crypto.randomUUID());
    if (!item) { setError('Enter a name, valid frequency and dose.'); return; }
    onSave({ ...item, readStatus: 'confirmed' }); setError('');
  }
  return <fieldset className="form-stack"><legend>Proposed medicine</legend>
    <label>Medicine name<input list={listId} value={name} onChange={(e) => setName(e.target.value)} /></label>
    <datalist id={listId}>{drugs.map((d) => <option key={d.drugId} value={d.brand} />)}</datalist>
    <label>Frequency (OD, BD, TDS, QID, HS or PRN)<input value={frequency} onChange={(e) => setFrequency(e.target.value)} /></label>
    <label>Units per dose<input type="number" min="0.001" step="any" value={units} onChange={(e) => setUnits(e.target.value)} /></label>
    <label>Ingredient if unknown<input value={salt} onChange={(e) => setSalt(e.target.value)} /></label>
    <label>Strength in mg, if known<input type="number" min="0.001" step="any" value={strength} onChange={(e) => setStrength(e.target.value)} /></label>
    <button type="button" className="button secondary" onClick={useMedicine}>Use proposed medicine</button>
    {error && <p role="alert">{error}</p>}
  </fieldset>;
}

export function LockedVisitPage() {
  const navigate = useNavigate();
  const [lock, setLock] = useState(null);
  const [data, setData] = useState(null);
  const [changes, setChanges] = useState([]);
  const [adds, setAdds] = useState([]);
  const [note, setNote] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      const current = await getVisitLock();
      if (!current) throw new Error();
      const view = await loadVisitData(current.patientId);
      const saved = await db.visit_notes.get(current.visitId);
      if (!active) return;
      setLock(current); setData(view); setDone(Boolean(saved));
      setChanges(current.share.medicines && current.share.allergies && current.share.warnings ? view.items.map((m) => ({ medicineId: m.id, action: 'continue' })) : []);
    }
    load().catch(() => setError('Could not load the visit. Enter the PIN to return.'));
    return () => { active = false; };
  }, []);
  function update(id, patch) {
    setChanges((old) => old.map((c) => c.medicineId === id ? { ...c, ...patch } : c));
  }
  const canPropose = Boolean(lock?.share.medicines && lock?.share.allergies && lock?.share.warnings);
  const allChanges = [...changes, ...adds.filter((a) => a.medicine).map((a) => ({ action: 'add', medicine: a.medicine }))];
  const complete = changes.every((c) => c.action !== 'change' || c.medicine) && adds.every((a) => a.medicine);
  const proposed = data ? proposedItems(data.items, allChanges.filter((c) => c.action !== 'change' || c.medicine)) : [];
  const report = data ? buildSafetyReport([{ items: proposed }], data.patient, data) : null;
  const warnings = data ? newWarnings(data.report, report) : [];
  const warningCards = data ? medicineCards([{ id: 'new', items: [...data.items, ...proposed], safety: warningReport(warnings) }]) : [];
  async function confirm(event) {
    event.preventDefault();
    if (!complete || !note.trim() || (warnings.length && !reason.trim())) return;
    setBusy(true); setError('');
    try {
      const entry = { id: lock.visitId, patientId: lock.patientId, note: note.trim(), changes: allChanges, sharedConsentAt: lock.consentAt, confirmedAt: new Date().toISOString(),
        ...(lock.appointmentId ? { appointmentId: lock.appointmentId } : {}),
        ...(lock.caregiverAgreed ? { caregiverAgreedAt: lock.consentAt } : {}),
        ...(lock.question ? { question: lock.question } : {}), ...(diagnosis.trim() ? { diagnosis: diagnosis.trim() } : {}),
        ...(reason.trim() ? { overrideReason: reason.trim() } : {}) };
      await saveConfirmedVisit(entry, lock.userId);
      setDone(true);
    } catch { setError('Could not save the visit note. Please retry.'); }
    finally { setBusy(false); }
  }
  async function leave(event) {
    event.preventDefault(); setError('');
    try {
      if (!(await unlockVisit(pin))) { setError('Incorrect PIN.'); return; }
      navigate('/visits?patientId=' + encodeURIComponent(lock?.patientId || ''), { replace: true });
    } catch { setError('Could not unlock Doctor mode.'); }
  }
  return <main className="page visit-mode form-stack">
    <h1>Doctor mode</h1><p>Entered during visit, not verified. The paper prescription remains the real one.</p>
    {error && <p role="alert">{error}</p>}
    {data && lock && <>
      <VisitSummary data={data} share={lock.share} question={lock.question} className="visit-print-summary" />
      <button type="button" className="button secondary no-print" onClick={() => window.print()}>Print shared summary</button>
    </>}
    {data && lock && !done && <form className="card form-stack no-print" onSubmit={confirm}>
      <h2>Visit note</h2>
      {warnings.length > 0 && <section role="alert"><h3>New warnings</h3>
        <ul>{warningCards.map((card) => <li key={card.id}>{card.text}
          {card.why.kind === 'unresolved' && <span className="small"> {card.why.detail}</span>}</li>)}</ul>
        <label>Reason to continue past these warnings<textarea value={reason} maxLength={1000} required onChange={(e) => setReason(e.target.value)} /></label>
      </section>}
      {canPropose && <>
        {changes.map((c) => <fieldset key={c.medicineId}><legend>{data.items.find((m) => m.id === c.medicineId)?.rawText}</legend>
          <label>Action<select value={c.action} onChange={(e) => update(c.medicineId, { action: e.target.value, medicine: undefined })}>
            <option value="continue">Continue</option><option value="change">Change</option><option value="stop">Stop</option></select></label>
          {c.action === 'change' && <MedicineEditor drugs={data.drugs} onSave={(medicine) => update(c.medicineId, { medicine })} />}
          {c.medicine && <p>Proposed · {c.medicine.rawText}</p>}
        </fieldset>)}
        {adds.map((a) => <fieldset key={a.id}><legend>Add medicine</legend>
          {a.medicine ? <p>{a.medicine.rawText}</p> : <MedicineEditor drugs={data.drugs}
            onSave={(medicine) => setAdds((old) => old.map((row) => row.id === a.id ? { ...row, medicine } : row))} />}
          <button type="button" className="button secondary" onClick={() => setAdds((old) => old.filter((row) => row.id !== a.id))}>Remove proposal</button>
        </fieldset>)}
        <button type="button" className="button secondary" onClick={() => setAdds((old) => [...old, { id: crypto.randomUUID() }])}>Propose another medicine</button>
      </>}
      <label>Diagnosis (optional)<input maxLength={300} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} /></label>
      <label>Visit note<textarea required maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <button className="button" disabled={busy || !complete || !note.trim() || (warnings.length > 0 && !reason.trim())}>Confirm and lock visit note</button>
    </form>}
    {done && <p role="status">Visit note confirmed and locked. Return the phone to the patient.</p>}
    <form className="card form-stack no-print" onSubmit={leave}>
      <label>Patient or caregiver PIN to leave Doctor mode<input type="password" inputMode="numeric" autoComplete="current-password"
        value={pin} onChange={(e) => setPin(e.target.value)} required /></label>
      <button className="button secondary">Unlock patient view</button>
    </form>
  </main>;
}
