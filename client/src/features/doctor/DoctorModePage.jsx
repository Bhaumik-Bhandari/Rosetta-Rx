/**
 * @file client/src/features/doctor/DoctorModePage.jsx - Patient share/consent setup and PIN-locked Doctor mode summary.
 * @explain Lets patients choose what to share, confirm consent, set a demo PIN, and lock the app onto a single doctor summary screen until the PIN is entered. Never displays "safe" and keeps unverified visit notices explicit.
 * @dependsOn doctorMode.js, Dexie repositories, patientReport.js, safety messages
 * @usedBy app/routes.jsx
 * @contract Build Spec Section 9 (Hand-over Visit)
 * @status real
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSession } from '../../auth/session.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { getPatient } from '../../db/repos/patients.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { listDrugs, listInteractions, listIngredients } from '../../db/repos/kb.js';
import { patientReport } from '../safety/patientReport.js';
import { medicineCards } from '../safety/medicineCards.js';
import { enterDoctorMode, exitDoctorMode, getDoctorModeState, hasSelectedShare, isValidPin } from './doctorMode.js';

export function DoctorModePage() {
  const navigate = useNavigate();
  const [lockState, setLockState] = useState(() => getDoctorModeState());
  const [patient, setPatient] = useState(null);
  const [records, setRecords] = useState([]);
  const [drugs, setDrugs] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [patientId, setPatientId] = useState('');
  const [shares, setShares] = useState({ allergies: true, medicines: true, warnings: true, unchecked: true });
  const [question, setQuestion] = useState('');
  const [consented, setConsented] = useState(false);
  const [caregiverAgreed, setCaregiverAgreed] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [setupError, setSetupError] = useState('');
  const [busy, setBusy] = useState(false);

  const [unlockPin, setUnlockPin] = useState('');
  const [unlockError, setUnlockError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      const currentLock = getDoctorModeState();
      setLockState(currentLock);
      const session = await getSession();
      const targetId = currentLock?.patientId || await getActivePatientId(session);
      if (!targetId) {
        if (active) { setLoadError('Open a patient profile before starting Doctor mode.'); setLoading(false); }
        return;
      }
      const [pat, rxList, drugRows, interactionRows, ingredientRows] = await Promise.all([
        getPatient(targetId),
        listPatientPrescriptions(targetId),
        listDrugs(),
        listInteractions(), listIngredients(),
      ]);
      if (!active) return;
      setPatientId(targetId);
      setPatient(pat || null);
      setRecords(rxList.filter((rx) => rx.status === 'confirmed'));
      setDrugs(drugRows);
      setInteractions(interactionRows);
      setIngredients(ingredientRows);
      setLoading(false);
    }
    load().catch(() => {
      if (active) { setLoadError('Could not load saved patient records on this device.'); setLoading(false); }
    });
    return () => { active = false; };
  }, []);

  const view = useMemo(
    () => (patient || records.length ? patientReport(records, patient, drugs, interactions, ingredients) : { records: [], report: null }),
    [records, patient, drugs, interactions, ingredients],
  );
  const cards = useMemo(() => (view.records.length ? medicineCards(view.records) : []), [view]);
  const medicineLines = useMemo(
    () => view.records.flatMap((rx) => (rx.items || []).map((item) => ({ ...item, rxId: rx.id }))),
    [view.records],
  );
  const uncheckedLines = useMemo(() => {
    const missingReport = view.records.filter((rx) => !rx.safety).length;
    const unresolved = view.report?.unresolved || [];
    return { missingReport, unresolved };
  }, [view]);

  async function startDoctorMode(event) {
    event.preventDefault();
    setSetupError('');
    if (pin !== confirmPin) {
      setSetupError('PIN entries do not match.');
      return;
    }
    setBusy(true);
    try {
      const next = await enterDoctorMode({ patientId, shares, question, pin, caregiverAgreed, consented });
      setLockState(next);
      setPin('');
      setConfirmPin('');
    } catch (error) {
      setSetupError(error.message || 'Could not start Doctor mode.');
    } finally {
      setBusy(false);
    }
  }

  async function leaveDoctorMode(event) {
    event.preventDefault();
    setUnlockError('');
    setBusy(true);
    try {
      const result = await exitDoctorMode(unlockPin);
      if (!result.ok) {
        setUnlockError(result.error);
        return;
      }
      setUnlockPin('');
      setLockState(null);
      navigate('/today', { replace: true });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p role="status">Loading Doctor mode…</p>;
  if (loadError) return <section className="card"><p role="alert">{loadError}</p></section>;

  if (lockState) {
    return <section className="form-stack">
      <div className="card attention-card">
        <h1>Doctor mode — Hand-over Visit</h1>
        <p><strong>Entered during visit, not verified.</strong> Demo data only — the paper prescription remains the real one.</p>
        <p className="small">Other app screens are locked until the patient enters their PIN. Consent recorded: {new Date(lockState.sharedConsentAt).toLocaleString()}{lockState.caregiverAgreed ? ' · Caregiver recorded patient agreement.' : ''}</p>
        <button className="button secondary no-print" type="button" onClick={() => window.print()}>Print summary</button>
      </div>

      {lockState.question && <div className="card">
        <h2>Patient’s question</h2>
        <p>{lockState.question}</p>
      </div>}

      {lockState.shares.allergies && <div className="card">
        <h2>Allergies</h2>
        {patient?.allergies?.length ? <ul>{patient.allergies.map((item) => <li key={item}>{item}</li>)}</ul> : <p>No allergies recorded on this device.</p>}
      </div>}

      {lockState.shares.medicines && <div className="card">
        <h2>Confirmed medicines ({medicineLines.length})</h2>
        {medicineLines.length ? <ul>{medicineLines.map((item) => (
          <li key={item.id}>
            <strong>{item.brandName || item.rawText}</strong>
            {item.salts?.length ? ` (${item.salts.map((s) => `${s.salt} ${s.strengthMg} mg`).join(', ')})` : ''}
            {item.dose ? ` · ${item.dose.perTakeCount} per dose, ${item.dose.timesPerDay}x/day${item.dose.asNeeded ? ' (as needed)' : ''}` : ''}
          </li>
        ))}</ul> : <p>No confirmed medicines are saved on this device.</p>}
      </div>}

      {lockState.shares.warnings && <div className="card">
        <h2>Findings from saved demo reports</h2>
        <p className="small">These are automated demo checks on unverified data. Absence of a flag does not mean a list is verified or free of risk.</p>
        {cards.length ? <div className="card-list">{cards.map((card) => (
          <article key={card.id} className={`card medicine-card level-${card.level}`}>
            <strong>{card.level === 'soon' ? 'ASK SOON' : card.level === 'space' ? 'SPACE THEM OUT' : 'ASK A PHARMACIST'}</strong>
            <p>{card.text}</p>
          </article>
        ))}</div> : <p>No automated demo flags appear in the saved reports. Unchecked items still require review.</p>}
      </div>}

      {lockState.shares.unchecked && <div className="card">
        <h2>Not checked / needs review</h2>
        {uncheckedLines.missingReport > 0 && <p>{uncheckedLines.missingReport} confirmed prescription(s) have no saved report.</p>}
        {uncheckedLines.unresolved.length > 0 ? <ul>{uncheckedLines.unresolved.map((entry, idx) => <li key={idx}>{entry.rawText || 'Unresolved line'} — could not be checked automatically.</li>)}</ul> : uncheckedLines.missingReport === 0 && <p>No unresolved lines recorded in cached reports. Manual check against the paper prescription is still required.</p>}
      </div>}

      <form className="card form-stack no-print" onSubmit={leaveDoctorMode}>
        <h2>Leave Doctor mode (patient PIN)</h2>
        <p className="small">The PIN is a demo safeguard, not strong security.</p>
        <label>Enter PIN to unlock app<input type="password" inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="off" value={unlockPin} onChange={(event) => setUnlockPin(event.target.value)} required /></label>
        {unlockError && <p role="alert" className="error">{unlockError}</p>}
        <button className="button" disabled={busy}>Unlock and return to Today</button>
      </form>
    </section>;
  }

  const canSubmit = consented && hasSelectedShare(shares) && isValidPin(pin) && pin === confirmPin;

  return <section className="form-stack">
    <div className="card">
      <h1>Show doctor</h1>
      <p>Choose what to share on this screen during your visit. Setting a PIN locks the rest of the app until you enter the PIN to leave Doctor mode.</p>
      <p className="small">Demo data only. The PIN is a demo safeguard, not strong security. Do not enter real patient diagnosis or private notes here.</p>
    </div>

    <form className="card form-stack" onSubmit={startDoctorMode}>
      <h2>1. Choose what to share</h2>
      <label><input type="checkbox" checked={shares.allergies} onChange={(event) => setShares((prev) => ({ ...prev, allergies: event.target.checked }))} /> Allergies</label>
      <label><input type="checkbox" checked={shares.medicines} onChange={(event) => setShares((prev) => ({ ...prev, medicines: event.target.checked }))} /> Confirmed medicines</label>
      <label><input type="checkbox" checked={shares.warnings} onChange={(event) => setShares((prev) => ({ ...prev, warnings: event.target.checked }))} /> Warnings & findings (demo checks)</label>
      <label><input type="checkbox" checked={shares.unchecked} onChange={(event) => setShares((prev) => ({ ...prev, unchecked: event.target.checked }))} /> Unchecked / unresolved items</label>

      <h2>2. Your question (optional)</h2>
      <label>Question for the doctor<input type="text" maxLength={500} placeholder="e.g. Are these two medicines meant to be taken together?" value={question} onChange={(event) => setQuestion(event.target.value)} /></label>

      <h2>3. Consent</h2>
      <label><input type="checkbox" checked={consented} onChange={(event) => setConsented(event.target.checked)} /> I agree to show the selected details on this screen during my visit.</label>
      <label><input type="checkbox" checked={caregiverAgreed} onChange={(event) => setCaregiverAgreed(event.target.checked)} /> Optional: A caregiver recorded that the patient agreed.</label>

      <h2>4. Set a 4 to 6 digit PIN</h2>
      <label>PIN (4–6 digits)<input type="password" inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="new-password" value={pin} onChange={(event) => setPin(event.target.value)} required /></label>
      <label>Confirm PIN<input type="password" inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="new-password" value={confirmPin} onChange={(event) => setConfirmPin(event.target.value)} required /></label>

      {setupError && <p role="alert" className="error">{setupError}</p>}
      <button className="button" disabled={busy || !canSubmit}>Lock screen & open Doctor mode</button>
    </form>
  </section>;
}
