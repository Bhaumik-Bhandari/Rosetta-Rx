import { useState } from 'react';
import { useTranslation } from 'react-i18next';

const fullImage = { x: 0, y: 0, w: 1, h: 1 };

export function cropRegion(region, field, value) {
  const next = { ...region, [field]: Math.max(0, Math.min(1, value)) };
  next.w = Math.max(0.1, Math.min(next.w, 1));
  next.h = Math.max(0.1, Math.min(next.h, 1));
  next.x = Math.min(next.x, 1 - next.w);
  next.y = Math.min(next.y, 1 - next.h);
  return next;
}

export function ImageCropPreview({ src }) {
  const { t } = useTranslation();
  const [size, setSize] = useState(null);
  const [region, setRegion] = useState(fullImage);
  return <figure className="crop-preview">
    <figcaption>{t('crop.title')}</figcaption>
    <img src={src} alt={t('crop.image')} onLoad={(event) => {
      const { naturalWidth, naturalHeight } = event.currentTarget;
      if (naturalWidth && naturalHeight) setSize({ w: naturalWidth, h: naturalHeight });
    }} />
    {size && <>
      <div className="crop-window" role="img" aria-label={t('crop.region')} style={{ aspectRatio: `${size.w * region.w} / ${size.h * region.h}` }}>
        <img src={src} alt="" style={{ width: `${100 / region.w}%`, height: `${100 / region.h}%`, left: `${-100 * region.x / region.w}%`, top: `${-100 * region.y / region.h}%` }} />
      </div>
      <details className="card">
        <summary>{t('crop.adjust')}</summary>
        <div className="form-stack">
          {['x', 'y', 'w', 'h'].map((field) => <label key={field}>{t('crop.' + field)}
            <input type="range" min={field === 'w' || field === 'h' ? 10 : 0} max="100" value={Math.round(region[field] * 100)}
              onChange={(event) => setRegion((current) => cropRegion(current, field, Number(event.target.value) / 100))} />
          </label>)}
          <button type="button" className="button secondary" onClick={() => setRegion(fullImage)}>{t('crop.reset')}</button>
        </div>
      </details>
    </>}
  </figure>;
}
