/**
 * @file client/src/features/capture/CapturePage.jsx - Opens an in-memory photo draft for review.
 * @explain The image remains in memory until each line is confirmed.
 * @dependsOn Dexie, session service and React Router
 * @usedBy app/routes.jsx
 * @contract Prescription
 * @status real
 */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { putPhotoDraft } from './photoDrafts.js';
import { getSession } from '../../auth/session.js';
import { cropPhoto } from './photoCrop.js';

export function CapturePage() {
  const { t } = useTranslation();
  const { id: patientId } = useParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [consent, setConsent] = useState(false);
  const [image, setImage] = useState(null);
  const [isSample, setIsSample] = useState(false);
  const [preview, setPreview] = useState('');
  const [crop, setCrop] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!image) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  function selectImage(nextImage, sample = false) {
    if (!nextImage) return;
    if (!consent) { setError('Please consent before sending a photo to the reader.'); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(nextImage.type) || nextImage.size > 5 * 1024 * 1024) {
      setError('flow.imageInvalid');
      return;
    }
    setError(''); setImage(nextImage); setIsSample(sample); setCrop({ x: 0, y: 0, width: 100, height: 100 });
  }
  async function captureImage() {
    if (!image || !consent || busy) return;
    setBusy(true);
    try {
      const session = await getSession();
      if (!session) throw new Error('Session unavailable.');
      const selected = await cropPhoto(image, crop);
      const id = crypto.randomUUID();
      const imageId = crypto.randomUUID();
      const draft = { id, patientId, source: 'photo', imageRef: imageId, items: [], status: 'draft', createdBy: session.user.id, createdAt: new Date().toISOString(), version: 1 };
      putPhotoDraft(draft, selected, new Date().toISOString(), isSample);
      navigate('/prescriptions/' + id + '/review');
    } catch { setError('flow.imageError'); }
    finally { setBusy(false); }
  }
  async function useDemoScan() {
    try {
      const response = await fetch('/demo-scan.png');
      if (!response.ok) throw new Error('Demo scan unavailable.');
      selectImage(await response.blob(), true);
    } catch { setError('flow.imageError'); }
  }

  return <section className="card form-stack"><h1>{t('flow.capture')}</h1>
    <p>{t('flow.synthetic')}</p>
    <label><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> I consent to sending this photo to the reading service for draft extraction.</label>
    <button disabled={!consent} className="button secondary" onClick={useDemoScan}>{t('flow.useDemo')}</button>
    <label>{t('flow.photo')}<input disabled={!consent} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => selectImage(event.target.files?.[0])} /></label>
    <label>{t('flow.upload')}<input disabled={!consent} type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => selectImage(event.target.files?.[0])} /></label>
    {preview && <fieldset className="form-stack"><legend>{t('cWork.crop')}</legend>
      <img src={preview} alt={t('cWork.selectedPhoto')} style={{ maxWidth: '100%', maxHeight: '24rem', objectFit: 'contain' }} />
      {['x', 'y', 'width', 'height'].map((field) => <label key={field}>{t('cWork.' + field)} · {crop[field]}%
        <input type="range" min={field === 'width' || field === 'height' ? 1 : 0} max="100"
          value={crop[field]} onChange={(event) => setCrop((old) => ({ ...old, [field]: Number(event.target.value) }))} />
      </label>)}
      <button className="button" disabled={!consent || busy} onClick={captureImage}>{t('cWork.readCrop')}</button>
      <button className="button secondary" onClick={() => { setImage(null); setIsSample(false); }}>{t('cWork.discard')}</button>
    </fieldset>}
    {error && <p role="alert">{t(error)}</p>}
  </section>;
}
