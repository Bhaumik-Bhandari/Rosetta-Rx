/** @file client/src/features/patients/PatientsPage.jsx - Lists cached patients and opens the create form. @owner A @author A (written with ChatGPT during the foundation task) @explain The page reads through the local repository so previously loaded patients remain available offline. Workers and supervisors can add fictional records to the outbox. @dependsOn patient repository, PatientForm, session service @usedBy app/routes.jsx @contract patient schema @status real */
import { useEffect, useMemo, useState } from 'react';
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
  const [query, setQuery] = useState('');
  async function refresh() { setPatients(await listPatients()); }
  useEffect(() => { refresh(); getSession().then(setSession); }, []);
  const canCreate = ['worker', 'supervisor'].includes(session?.user.role);
  const filteredPatients = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return patients;
    return patients.filter((patient) => (
      (patient.name || '').toLowerCase().includes(term)
      || (patient.village || '').toLowerCase().includes(term)
    ));
  }, [patients, query]);

  return <section className="workspace-stack">
    <header className="page-header">
      <div><h1>{t('patientList.title')}</h1></div>
      <div className="page-header-actions">
        {canCreate && <button className="button" onClick={() => setShowForm(!showForm)}>{t(showForm ? 'family.cancel' : 'patientList.add')}</button>}
      </div>
    </header>
    {showForm && <PatientForm userId={session.user.id} onCreated={() => { setShowForm(false); refresh(); }} />}
    {patients.length > 0 && (
      <label className="form-stack">
        <span>{t('patientList.searchLabel')}</span>
        <input
          type="search"
          className="search-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('patientList.searchPlaceholder')}
        />
      </label>
    )}
    {patients.length === 0 ? (
      <p className="card">{t('patientList.empty')}</p>
    ) : filteredPatients.length === 0 ? (
      <p className="card">{t('patientList.noMatches')}</p>
    ) : (
      <ul className="card-list">
        {filteredPatients.map((patient) => (
          <li key={patient.id}>
            <Link to={`/patients/${patient.id}`} className="card">
              <strong>{patient.name}</strong>
              <span>{patient.village}</span>
              {patient.allergies?.length > 0 && (
                <span className="small">{t('patientList.allergies')}: {patient.allergies.join(', ')}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    )}
  </section>;
}
