/**
 * @file client/src/features/patients/PatientEditPage.jsx - Edits a cached patient record.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Simple mode presents one question at a time. Family edits stay on the device, and account edits enter the sync queue.
 * @dependsOn patient repositories, session service and QuestionSteps
 * @usedBy app/routes.jsx
 * @contract Patient and Change
 * @status real
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getSession } from '../../auth/session.js';
import { getPatient } from '../../db/repos/patients.js';
import { queuePatientFields } from '../../db/repos/patientEdits.js';
import { isLocalFamilyProfile, updateFamilyProfile } from '../../db/repos/familyProfiles.js';
import { QuestionSteps } from '../elderly/QuestionSteps.jsx';

export function PatientEditPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getPatient(id).then((record) => {
      if (!record) { setError('profile.missing'); return; }
      setPatient(record);
      setForm({ name: record.name, dob: record.dob, village: record.village, phone: record.phone || '', caregiverName: record.caregiverName || '',
        allergies: (record.allergies || []).join(', '), conditions: (record.conditions || []).join(', ') });
    }).catch(() => setError('profile.loadError'));
  }, [id]);
  function update(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  async function save(event) {
    event.preventDefault();
    try {
      const session = await getSession();
      if (!session) throw new Error('Session unavailable.');
      const list = (value) => value.split(',').map((part) => part.trim()).filter(Boolean);
      const fields = { ...form, allergies: list(form.allergies), conditions: list(form.conditions) };
      if (await isLocalFamilyProfile(id)) {
        await updateFamilyProfile(session, id, fields);
        navigate('/family');
        return;
      }
      await queuePatientFields(patient, fields, session.user.id);
      navigate(session.user.role === 'patient' ? '/records' : '/patients/' + id);
    } catch { setError('profile.saveError'); }
  }
  if (!form) return <p role="status">{error ? t(error) : '…'}</p>;
  const fields = ['name', 'dob', 'village', 'phone', 'caregiverName', 'allergies', 'conditions'];
  const questions = fields.map((field) => <label>{field === 'caregiverName' ? 'Caregiver name (optional)' : t('profile.' + field)}
    <input name={field} type={field === 'dob' ? 'date' : 'text'} required={['name', 'dob', 'village'].includes(field)} value={form[field]} onChange={update} />
  </label>);
  return <section className="card form-stack"><h1>{t('profile.title')}</h1>
    <QuestionSteps questions={questions} onSubmit={save} submitLabel={t('profile.save')} />
    {error && <p role="alert">{t(error)}</p>}
  </section>;
}
