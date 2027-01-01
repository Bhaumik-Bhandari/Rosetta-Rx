/** @file client/src/features/patients/PatientForm.jsx - Captures a synthetic patient into the local outbox. @owner A @author A (written with ChatGPT during the foundation task) @explain The form collects basic fields and saves locally even without a network connection. The repository creates the UUID and sync change. @dependsOn patient repository @usedBy PatientsPage.jsx @contract shared/schemas/patient.schema.json @status real */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPatient } from '../../db/repos/patients.js';

export function PatientForm({ userId, onCreated }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [village, setVillage] = useState('');
  const [caregiverName, setCaregiverName] = useState('');
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    try { await createPatient({ name: name.trim(), dob, village: village.trim(), caregiverName: caregiverName.trim(), allergies: [], conditions: [] }, userId); onCreated(); }
    catch { setError('profile.saveError'); }
  }
  return <form className="card form-stack" onSubmit={submit}>
    <label>{t('patientList.name')}<input required value={name} onChange={(event) => setName(event.target.value)} /></label>
    <label>{t('profile.dob')}<input required type="date" value={dob} onChange={(event) => setDob(event.target.value)} /></label>
    <label>{t('profile.village')}<input required value={village} onChange={(event) => setVillage(event.target.value)} /></label>
    <label>Caregiver name (optional)<input value={caregiverName} onChange={(event) => setCaregiverName(event.target.value)} /></label>
    {error && <p role="alert" className="error">{t(error)}</p>}
    <button className="button">{t('profile.save')}</button>
  </form>;
}
