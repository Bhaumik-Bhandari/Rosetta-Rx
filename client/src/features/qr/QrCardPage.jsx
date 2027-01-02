/**
 * @file client/src/features/qr/QrCardPage.jsx - Creates a local fictional patient QR card.
 * @explain A person chooses a confirmed prescription and previews the text before generating a QR image.
 * @dependsOn patient repositories, qrcode and cardText.js
 * @usedBy app/routes.jsx
 * @contract Prescription
 * @status real
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSession } from '../../auth/session.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { getPatient } from '../../db/repos/patients.js';
import { listPatientPrescriptions } from '../../db/repos/prescriptions.js';
import { buildCardText, cardFits } from './cardText.js';
import './qr-card.css';

export function QrCardPage() {
  const { t, i18n } = useTranslation();
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState('');
  const [includeName, setIncludeName] = useState(false);
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      const id = await getActivePatientId(await getSession());
      if (!id) { if (active) setError('qr.noPatient'); return; }
      const [patient, records] = await Promise.all([getPatient(id), listPatientPrescriptions(id)]);
      if (!active) return;
      const confirmed = records.filter((record) => record.status === 'confirmed' && record.items?.length)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setData({ patient, records: confirmed });
      setSelected(confirmed[0]?.id || '');
    }
    load().catch(() => { if (active) setError('qr.loadError'); });
    return () => { active = false; };
  }, []);
  const record = data?.records.find((item) => item.id === selected);
  const now = new Date();
  const printedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const text = buildCardText(record, data?.patient?.name || '', includeName, {
    title: t('qr.title'), patient: t('qr.patient'), lines: t('qr.lines'), printed: t('qr.printed'),
  }, printedDate);
  const fits = cardFits(text);
  useEffect(() => { setImage(''); }, [text]);
  async function generate() {
    if (!fits) { setError('qr.tooLong'); return; }
    setBusy(true); setError('');
    try {
      const { default: QRCode } = await import('qrcode');
      setImage(await QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 4, width: 480 }));
    } catch { setError('qr.generateError'); }
    finally { setBusy(false); }
  }
  return <section className="qr-card-page form-stack">
    <div className="card form-stack no-print">
      <h1>{t('qr.title')}</h1><p>{t('qr.warning')}</p>
      {error && <p role="alert">{t(error)}</p>}
      {!data && !error && <p role="status">{t('qr.loading')}</p>}
      {data && !data.records.length && <p>{t('qr.empty')}</p>}
      {data?.records.length > 0 && <>
        <label>{t('qr.choose')}<select value={selected} disabled={busy} onChange={(event) => { setSelected(event.target.value); setError(''); setImage(''); }}>
          {data.records.map((item) => <option value={item.id} key={item.id}>{new Date(item.createdAt).toLocaleDateString(i18n.resolvedLanguage)}</option>)}
        </select></label>
        <label><input type="checkbox" checked={includeName} disabled={busy} onChange={(event) => { setIncludeName(event.target.checked); setImage(''); }} /> {t('qr.includeName')}</label>
        <h2>{t('qr.preview')}</h2><pre className="qr-preview">{text}</pre>
        {fits
          ? <button className="button" disabled={busy || !text} onClick={generate}>{t('qr.generate')}</button>
          : <p role="status">{t('qr.printFallback')}</p>}
      </>}
    </div>
    {image && <div className="card qr-print">
      <h2>{t('qr.title')}</h2><img src={image} alt={t('qr.image')} />
      <pre className="qr-preview">{text}</pre>
      <p className="qr-warning">{t('qr.warning')}</p>
      <p>{t('qr.demo')}</p>
      <div className="medicine-actions no-print">
        <a className="button secondary" href={image} download="rosetta-rx-demo-card.png">{t('qr.download')}</a>
        <button className="button secondary" onClick={() => window.print()}>{t('qr.print')}</button>
      </div>
    </div>}
    {!image && text && !fits && <div className="card qr-print">
      <h2>{t('qr.title')}</h2>
      <p>{t('qr.printFallback')}</p>
      <pre className="qr-preview">{text}</pre>
      <p className="qr-warning">{t('qr.warning')}</p>
      <p>{t('qr.demo')}</p>
      <div className="medicine-actions no-print">
        <button className="button secondary" onClick={() => window.print()}>{t('qr.print')}</button>
      </div>
    </div>}
  </section>;
}
