/**
 * @file client/src/features/capture/CapturePage.jsx - Saves a demo image and draft locally.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The image is saved before review so it remains available on the device.
 * @dependsOn Dexie, session service and React Router
 * @usedBy app/routes.jsx
 * @contract Prescription
 * @status real
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { saveCapturedDraft } from '../../db/repos/images.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { getSession } from '../../auth/session.js';

export function CapturePage() {
  const { t } = useTranslation();
  const { id: patientId } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState([]);
  useEffect(() => {
    let active = true;
    listPatientPrescriptions(patientId).then((records) => {
      if (active) setDrafts(records.filter((record) => record.status === 'draft')
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    }).catch(() => { if (active) setError('flow.draftError'); });
    return () => { active = false; };
  }, [patientId]);
  async function captureImage(image, isSample = false) {
    if (!image) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type) || image.size > 5 * 1024 * 1024) {
      setError('flow.imageInvalid');
      return;
    }
    try {
      const session = await getSession();
      if (!session) throw new Error('Session unavailable.');
      const draft = await saveCapturedDraft(image, patientId, session.user.id, isSample);
      navigate('/prescriptions/' + draft.id + '/review');
    } catch { setError('flow.imageError'); }
  }
  async function useDemoScan() {
    try {
      const response = await fetch('/demo-scan.png');
      if (!response.ok) throw new Error('Demo scan unavailable.');
      await captureImage(await response.blob(), true);
    } catch { setError('flow.imageError'); }
  }

  return <section className="card form-stack"><h1>{t('flow.capture')}</h1>
    <p>{t('flow.synthetic')}</p>
    <button className="button secondary" onClick={useDemoScan}>{t('flow.useDemo')}</button>
    <label>{t('flow.photo')}<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => captureImage(event.target.files?.[0])} /></label>
    <label>{t('flow.upload')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => captureImage(event.target.files?.[0])} /></label>
    {drafts.length > 0 && <section className="card form-stack">
      <h2>{t('flow.unfinished')}</h2>
      <ul>{drafts.map((draft) => <li key={draft.id}>
        <Link to={'/prescriptions/' + draft.id + '/review'}>
          {t('flow.resume', { date: new Date(draft.createdAt).toLocaleString() })}
        </Link>
      </li>)}</ul>
    </section>}
    {error && <p role="alert">{t(error)}</p>}
  </section>;
}
