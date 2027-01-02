import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { db } from '../../db/db.js';
import { estimateRefill } from './refillEstimate.js';

function Quantity({ patientId, recordId, item }) {
  const { i18n, t } = useTranslation();
  const key = ['refill', patientId, recordId, item.id].join(':');
  const [quantity, setQuantity] = useState('');
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    db.meta.get(key).then((entry) => {
      if (active && entry?.value) { setSaved(entry.value); setQuantity(String(entry.value.quantity)); }
    }).catch(() => {});
    return () => { active = false; };
  }, [key]);
  async function save(event) {
    event.preventDefault();
    const recordedAt = new Date().toISOString();
    if (!estimateRefill(item, quantity, recordedAt)) { setError('cWork.invalidQuantity'); return; }
    try {
      const value = { quantity: Number(quantity), recordedAt };
      await db.meta.put({ key, value }); setSaved(value); setError('');
    } catch { setError('cWork.quantityError'); }
  }
  const estimate = saved && estimateRefill(item, saved.quantity, saved.recordedAt);
  return <form className="card form-stack" onSubmit={save}>
    <strong>{item.brandName || item.rawText}</strong>
    <label>{t('cWork.unitsHeld')}<input type="number" min="0" step="any" required value={quantity}
      onChange={(event) => setQuantity(event.target.value)} /></label>
    <button className="button secondary">{t('cWork.updateQuantity')}</button>
    {estimate && <p>{t('cWork.estimate', { days: estimate.days, date: new Date(saved.recordedAt).toLocaleDateString(i18n.resolvedLanguage) })}
      {' '}{t('cWork.refillDate', { date: new Date(estimate.date).toLocaleDateString(i18n.resolvedLanguage) })}</p>}
    {error && <p role="alert">{t(error)}</p>}
  </form>;
}

export function RefillEstimates({ patientId, records }) {
  const { t } = useTranslation();
  const entries = records.filter((record) => record.status === 'confirmed').flatMap((record) =>
    (record.items || []).filter((item) => estimateRefill(item, 1, '2026-01-01T12:00:00Z') !== null)
      .map((item) => ({ recordId: record.id, item })));
  return <section className="form-stack"><h2>{t('cWork.refills')}</h2>
    <p>{t('cWork.refillHelp')}</p>
    {entries.length ? entries.map(({ recordId, item }) =>
      <Quantity key={recordId + ':' + item.id} patientId={patientId} recordId={recordId} item={item} />)
      : <p>{t('cWork.noRefills')}</p>}
  </section>;
}
