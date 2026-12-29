/** @file client/src/features/patients/PatientsPage.jsx - Lists cached patients and opens the create form. @owner A @author A (written with ChatGPT during the foundation task) @explain The page reads through the local repository so previously loaded patients remain available offline. Workers and supervisors can add fictional records to the outbox. @dependsOn patient repository, PatientForm, session service @usedBy app/routes.jsx @contract patient schema @status real */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { listPatients } from '../../db/repos/patients.js';
import { getSession } from '../../auth/session.js';
import { PatientForm } from './PatientForm.jsx';

export function PatientsPage() {
  const { t } = useTranslation();
  const [patients, setPatients] = useState([]);
  const [session, setSession] = useState(null);
  const [showForm, setShowForm] = useState(false);
  async function refresh() { setPatients(await listPatients()); }
  useEffect(() => { refresh(); getSession().then(setSession); }, []);
  const canCreate = ['worker', 'supervisor'].includes(session?.user.role);
  return <section>
    <div className="section-heading"><h1>{t('patientList.title')}</h1>{canCreate && <button className="button" onClick={() => setShowForm(!showForm)}>{t(showForm ? 'family.cancel' : 'patientList.add')}</button>}</div>
    {showForm && <PatientForm userId={session.user.id} onCreated={() => { setShowForm(false); refresh(); }} />}
    {patients.length === 0 ? <p>{t('patientList.empty')}</p> : <ul className="card-list">{patients.map((patient) => <li key={patient.id}><Link to={`/patients/${patient.id}`} className="card"><strong>{patient.name}</strong><span>{patient.village}</span></Link></li>)}</ul>}
  </section>;
}
