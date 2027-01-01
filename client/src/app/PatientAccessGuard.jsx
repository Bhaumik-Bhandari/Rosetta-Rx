/**
 * @file client/src/app/PatientAccessGuard.jsx - Guards cached patient links.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Direct links must pass the same account check as the patient list. Prescription links use the patient ID on the saved record.
 * @dependsOn React Router, Dexie and patient repository
 * @usedBy app/routes.jsx
 * @contract local patient access
 * @status real
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { db } from '../db/db.js';
import { getPhotoDraft } from '../features/capture/photoDrafts.js';
import { getPatient } from '../db/repos/patients.js';

export function PatientAccessGuard({ children, prescription = false }) {
  const { t } = useTranslation();
  const { id } = useParams();
  const [access, setAccess] = useState(null);
  useEffect(() => {
    let active = true;
    setAccess(null);
    async function check() {
      const patientId = prescription ? (getPhotoDraft(id)?.record || await db.prescriptions.get(id))?.patientId : id;
      const patient = await getPatient(patientId);
      if (active) setAccess({ id, allowed: Boolean(patient) });
    }
    check().catch(() => { if (active) setAccess({ id, allowed: false }); });
    return () => { active = false; };
  }, [id, prescription]);
  if (access?.id !== id) return <p role="status">{t('access.loading')}</p>;
  if (!access.allowed) return <p role="alert">{t('access.unavailable')}</p>;
  return children;
}
