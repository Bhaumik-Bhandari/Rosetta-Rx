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
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { db } from '../../db/db.js';
import { getSession } from '../../auth/session.js';

export function CapturePage() {
  const { t } = useTranslation();
  const { id: patientId } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  async function captureImage(image) {
    if (!image) return;
    if (!consent) { setError('Please consent before sending a photo to the reader.'); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type) || image.size > 5 * 1024 * 1024) {
      setError('flow.imageInvalid');
      return;
    }
    try {
      const session = await getSession();
      if (!session) throw new Error('Session unavailable.');
      const id = crypto.randomUUID();
      const imageId = crypto.randomUUID();
      const draft = { id, patientId, source: 'photo', imageRef: imageId, items: [], status: 'draft', createdBy: session.user.id, createdAt: new Date().toISOString(), version: 1 };
      await db.transaction('rw', db.images, db.prescriptions, db.meta, async () => {
        await db.meta.put({ key: 'photoConsent:' + imageId, value: new Date().toISOString() });
        await db.images.add({ id: imageId, prescriptionId: id, blob: image });
        await db.prescriptions.add(draft);
      });
      navigate('/prescriptions/' + id + '/review');
    } catch { setError('flow.imageError'); }
  }
  async function useDemoScan() {
    try {
      const response = await fetch('/demo-scan.png');
      if (!response.ok) throw new Error('Demo scan unavailable.');
      await captureImage(await response.blob());
    } catch { setError('flow.imageError'); }
  }

  return <section className="card form-stack"><h1>{t('flow.capture')}</h1>
    <p>{t('flow.synthetic')}</p>
    <label><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> I consent to sending this photo to the reading service for draft extraction.</label>
    <button disabled={!consent} className="button secondary" onClick={useDemoScan}>{t('flow.useDemo')}</button>
    <label>{t('flow.photo')}<input disabled={!consent} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => captureImage(event.target.files?.[0])} /></label>
    <label>{t('flow.upload')}<input disabled={!consent} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => captureImage(event.target.files?.[0])} /></label>
    {error && <p role="alert">{t(error)}</p>}
  </section>;
}
