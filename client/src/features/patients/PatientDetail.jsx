/** @file client/src/features/patients/PatientDetail.jsx - Displays a patient from IndexedDB. @owner A @author A (written with ChatGPT during the foundation task) @explain The detail view reads the same local record as the list, so it works after an offline reload. @dependsOn patient repository and React Router @usedBy app/routes.jsx @contract shared/schemas/patient.schema.json @status real */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getSession } from '../../auth/session.js';
import { removePatientLocally } from '../../db/repos/deletePatient.js';
import { useNavigate } from 'react-router-dom';
import { getPatient } from '../../db/repos/patients.js';

export function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  async function remove() {
    if (!window.confirm('Delete this patient and their local records? This cannot be undone.')) return;
    try {
      const session = await getSession();
      if (!session) throw new Error();
      await removePatientLocally(id, session.user.id);
      navigate(session.user.role === 'patient' ? '/today' : '/patients');
    } catch { setError('Could not delete the patient.'); }
  }
  const [patient, setPatient] = useState(undefined);
  useEffect(() => { getPatient(id).then(setPatient); }, [id]);
  if (patient === undefined) return <p>Loading patient…</p>;
  if (!patient) return <p>Patient not found in the local cache.</p>;
  return <article className="card"><Link to="/patients">← Patients</Link><h1>{patient.name}</h1>
    <dl><dt>Date of birth</dt><dd>{patient.dob}</dd><dt>Village</dt><dd>{patient.village}</dd>
      <dt>Allergies</dt><dd>{patient.allergies?.join(', ') || 'None recorded'}</dd></dl>
    <button className="button secondary" onClick={remove}>Delete patient</button>
    {error && <p role="alert">{error}</p>}
    <Link className="button secondary" to={`/patients/${id}/edit`}>Edit patient</Link>
    <Link className="button secondary" to={`/patients/${id}/records`}>Records</Link>
    <Link className="button secondary" to={`/patients/${id}/medicines`}>Check medicines</Link>
    <Link className="button secondary" to={`/visits?patientId=${encodeURIComponent(id)}`}>Visits</Link>
    <Link className="button" to={`/patients/${id}/prescription`}>Add demo prescription</Link>
    <Link className="button secondary" to={`/patients/${id}/capture`}>Capture demo image</Link>
  </article>;
}
