/**
 * @file client/src/features/safety/SafetyPage.jsx - Displays one saved report in patient language.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The page reads the saved prescription and uses the same cards and schedule as My medicines. This keeps the explanation consistent with the patient view.
 * @dependsOn prescription and knowledge base repositories, MedicineReport.jsx
 * @usedBy app/routes.jsx
 * @contract SafetyReport and Prescription
 * @status real
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getPrescription } from '../../db/repos/prescriptions.js';
import { listDrugs } from '../../db/repos/kb.js';
import { MedicineReport } from './MedicineReport.jsx';
import { message } from './messages.js';

export function SafetyPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([getPrescription(id), listDrugs()])
      .then(([record, drugs]) => { if (active) setData({ record, drugs }); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [id]);
  if (error) return <p role="alert">{message('loadError')}</p>;
  if (!data) return <p>{message('loading')}</p>;
  if (!data.record?.safety) return <p>{message('noSchedule')}</p>;
  return <MedicineReport records={[data.record]} drugs={data.drugs} />;
}
