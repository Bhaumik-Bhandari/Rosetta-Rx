/** @file client/src/features/patients/PatientDetail.jsx - Displays a patient from IndexedDB. @owner A @author A (written with ChatGPT during the foundation task) @explain The detail view reads the same local record as the list, so it works after an offline reload. @dependsOn patient repository and React Router @usedBy app/routes.jsx @contract shared/schemas/patient.schema.json @status real */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getPatient } from '../../db/repos/patients.js';

export function PatientDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [patient, setPatient] = useState(undefined);
  useEffect(() => {
    let active = true;
    setPatient(undefined);
    getPatient(id).then((record) => { if (active) setPatient(record || null); })
      .catch(() => { if (active) setPatient(null); });
    return () => { active = false; };
  }, [id]);
  if (patient === undefined) return <p role="status">{t('patientList.loading')}</p>;
  if (!patient) return <p>{t('profile.missing')}</p>;
  return <article className="card"><Link to="/patients">← {t('patientList.title')}</Link><h1>{patient.name}</h1>
    <dl><dt>{t('profile.dob')}</dt><dd>{patient.dob}</dd><dt>{t('profile.village')}</dt><dd>{patient.village}</dd>
      <dt>{t('patientList.allergies')}</dt><dd>{patient.allergies?.join(', ') || t('patientList.none')}</dd></dl>
    <Link className="button secondary" to={`/patients/${id}/edit`}>{t('records.edit')}</Link>
    <Link className="button secondary" to={`/patients/${id}/records`}>{t('records.title')}</Link>
    <Link className="button secondary" to={`/patients/${id}/medicines`}>{t('patientList.check')}</Link>
    <Link className="button" to={`/patients/${id}/prescription`}>{t('today.type')}</Link>
    <Link className="button secondary" to={`/patients/${id}/capture`}>{t('today.camera')}</Link>
  </article>;
}
