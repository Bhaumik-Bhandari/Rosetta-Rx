import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cropPhoto } from '../capture/photoCrop.js';

export function LineCrop({ image, originalUrl }) {
  const { t } = useTranslation();
  const [crop, setCrop] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const [blob, setBlob] = useState(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!blob) return undefined;
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => { URL.revokeObjectURL(next); };
  }, [blob]);
  async function apply() {
    try { setBlob(await cropPhoto(image, crop)); setError(false); }
    catch { setError(true); }
  }
  return <details className="form-stack">
    <summary>{t('cWork.crop')}</summary>
    <img src={url || originalUrl} alt={t('cWork.selectedPhoto')} style={{ maxWidth: '100%', maxHeight: '16rem', objectFit: 'contain' }} />
    {['x', 'y', 'width', 'height'].map((field) => <label key={field}>{t('cWork.' + field)} · {crop[field]}%
      <input type="range" min={field === 'width' || field === 'height' ? 1 : 0} max="100"
        value={crop[field]} onChange={(event) => setCrop((old) => ({ ...old, [field]: Number(event.target.value) }))} />
    </label>)}
    <button className="button secondary" onClick={apply}>{t('cWork.crop')}</button>
    {error && <p role="alert">{t('flow.imageError')}</p>}
  </details>;
}
