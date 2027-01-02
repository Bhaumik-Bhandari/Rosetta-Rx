import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readPrescription } from '../../services/aiClient.js';
import { makeBagItem, readerText, suggestBagProducts } from './bagCheck.js';

export function BagScanner({ patientId, drugs, onAdd }) {
  const { t } = useTranslation();
  const [consent, setConsent] = useState(false);
  const [text, setText] = useState('');
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  useEffect(() => () => { request.current += 1; }, []);
  const matches = suggestBagProducts(text, drugs);

  async function scan(image) {
    if (!image || !consent || !patientId || busy) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type) || image.size > 5 * 1024 * 1024) {
      setMessage('cWork.imageInvalid'); return;
    }
    const current = ++request.current;
    setBusy(true); setMessage(''); setText(''); setSelected('');
    try {
      const result = await readPrescription(image, patientId);
      if (current !== request.current) return;
      const recognized = readerText(result);
      setText(recognized);
      if (!recognized) setMessage('cWork.noText');
    } catch {
      if (current === request.current) setMessage('cWork.unavailable');
    } finally { if (current === request.current) setBusy(false); }
  }

  function confirm() {
    const drug = matches.find((entry) => entry.drug.drugId === selected)?.drug;
    if (!drug) return;
    onAdd(makeBagItem({ id: crypto.randomUUID(), drug }));
    setText(''); setSelected(''); setMessage('cWork.reviewed');
  }

  return <section className="surface-panel form-stack">
    <h2>{t('cWork.scanBox')}</h2>
    <p>{t('cWork.scanHelp')}</p>
    {!patientId && <p>{t('cWork.selectPatient')}</p>}
    <label><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
      {t('cWork.consent')}</label>
    <label>{t('cWork.photo')}<input type="file" accept="image/jpeg,image/png,image/webp"
      capture="environment" disabled={!consent || !patientId || busy} onChange={(e) => {
        scan(e.target.files?.[0]); e.target.value = '';
      }} /></label>
    {busy && <p role="status">{t('cWork.reading')}</p>}
    {message && <p role="status">{t(message)}</p>}
    {text && <div className="form-stack">
      <p>{t('cWork.unverified')} · {text}</p>
      {matches.length ? <label>{t('cWork.chooseProduct')}
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">{t('cWork.chooseMatch')}</option>
          {matches.map(({ drug }) => <option key={drug.drugId} value={drug.drugId}>{drug.brand}</option>)}
        </select></label> : <p>{t('cWork.noMatch')}</p>}
      <button className="button" disabled={!selected} onClick={confirm}>{t('cWork.confirmBox')}</button>
      <button className="button secondary" onClick={() => { setText(''); setSelected(''); setMessage('cWork.discarded'); }}>{t('cWork.reject')}</button>
    </div>}
  </section>;
}
