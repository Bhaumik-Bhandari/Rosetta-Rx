/**
 * @file client/src/features/safety/BagCheckPage.jsx - Temporary offline medicine bag checker without modifying saved prescriptions.
 * @explain Temporary bag, kept only in memory, checked against the active patient's saved medicines. Nothing is written to the database.
 * @dependsOn bagCheck.js, bagCheckData.js, engine/search.js, react-i18next
 * @usedBy app/routes.jsx
 * @status real
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { searchDrugs } from '../../engine/search.js';
import { checkBag, makeBagItem, sameBagProduct } from './bagCheck.js';
import { loadBagCheckData } from './bagCheckData.js';
import { BagScanner } from './BagScanner.jsx';

// Earlier builds stored one shared bag for every patient. Remove it.
const OLD_BAG_KEY = 'rosetta_bag_check_v1';
const emptyDose = { units: '', frequency: '', maxDoses: '' };
const newId = () => `bag-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;

function DoseFields({ value, onChange, t }) {
  const set = (field) => (event) => onChange({ ...value, [field]: event.target.value });
  return <>
    <label>{t('bagCheck.units')}
      <input type="number" min="0.001" step="any" value={value.units} onChange={set('units')} />
    </label>
    <label>{t('bagCheck.frequency')}
      <select value={value.frequency} onChange={set('frequency')}>
        <option value="">{t('bagCheck.notKnown')}</option>
        {[1, 2, 3, 4].map((count) => <option key={count} value={String(count)}>{t('bagCheck.timesADay', { count })}</option>)}
        <option value="sos">{t('bagCheck.asNeeded')}</option>
      </select>
    </label>
    {value.frequency === 'sos' && <label>{t('bagCheck.maxDoses')}
      <input type="number" min="1" step="1" value={value.maxDoses} onChange={set('maxDoses')} />
    </label>}
  </>;
}

export function BagCheckPage() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [bag, setBag] = useState([]);
  const [knownDose, setKnownDose] = useState(emptyDose);
  const [customDose, setCustomDose] = useState(emptyDose);
  const drugs = data?.kb.drugs || [];
  const patientId = data?.patient?.id || '';
  const [query, setQuery] = useState('');
  const [selectedDrugId, setSelectedDrugId] = useState('');
  const [customName, setCustomName] = useState('');
  const [pendingDuplicate, setPendingDuplicate] = useState(null);

  useEffect(() => {
    let active = true;
    try { globalThis.localStorage?.removeItem(OLD_BAG_KEY); } catch { /* Storage may be blocked. */ }
    loadBagCheckData()
      .then((loaded) => { if (active) setData(loaded); })
      .catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, []);

  const filteredDrugs = useMemo(
    () => (query.trim() ? searchDrugs(query, drugs) : drugs.slice(0, 25)), [drugs, query]);

  function addEntry(entry, allowDuplicate = false) {
    const match = bag.find((item) => sameBagProduct(item, entry));
    if (match && !allowDuplicate) {
      setPendingDuplicate(entry);
      return;
    }
    setBag((prev) => [...prev, entry]);
    setPendingDuplicate(null);
    setCustomName('');
    setKnownDose(emptyDose);
    setCustomDose(emptyDose);
  }

  function addSelectedDrug(event) {
    event.preventDefault();
    const drug = filteredDrugs.find((item) => item.drugId === selectedDrugId);
    if (!drug) return;
    addEntry(makeBagItem({ id: newId(), drug, ...knownDose }));
  }

  function addUnknownItem(event) {
    event.preventDefault();
    const name = customName.trim();
    if (!name) return;
    addEntry(makeBagItem({ id: newId(), name, ...customDose }));
  }

  // Without a patient and demo data no comparison is possible, so no result is shown.
  const ready = Boolean(data?.patient && data.kb.drugs.length && data.kb.interactions.length);
  const result = useMemo(
    () => (ready && bag.length ? checkBag(data.patient, data.saved, bag, data.kb) : null),
    [ready, bag, data],
  );
  const everyItem = [...(data?.saved || []), ...bag];
  const nameOf = (id) => everyItem.find((item) => item.id === id)?.brandName
    || everyItem.find((item) => item.id === id)?.rawText || '';
  const noteText = (key) => t('bagCheck.' + key.replace('check.', 'note_'));

  return <section className="workspace-stack">
    <header className="page-header">
      <div>
        <h1>{t('bagCheck.title')}</h1>
        <p className="page-lead">{t('bagCheck.subtitle')}</p>
      </div>
    </header>

    <BagScanner patientId={patientId} drugs={drugs} onAdd={addEntry} />
    <div className="split-panels">
      <form className="surface-panel form-stack" onSubmit={addSelectedDrug}>
        <h2>{t('bagCheck.addKnown')}</h2>
        <label>
          {t('bagCheck.search')}
          <input type="search" value={query} onChange={(event) => { setQuery(event.target.value); setSelectedDrugId(''); }} placeholder={t('bagCheck.searchPlaceholder')} />
        </label>
        <label>
          {t('bagCheck.chooseBrand')}
          <select value={selectedDrugId} onChange={(event) => setSelectedDrugId(event.target.value)}>
            <option value="">—</option>
            {filteredDrugs.map((drug) => <option key={drug.drugId} value={drug.drugId}>{drug.brand}</option>)}
          </select>
        </label>
        <DoseFields value={knownDose} onChange={setKnownDose} t={t} />
        <button type="submit" className="button" disabled={!filteredDrugs.some((drug) => drug.drugId === selectedDrugId)}>{t('bagCheck.addBtn')}</button>
      </form>

      <form className="surface-panel form-stack" onSubmit={addUnknownItem}>
        <h2>{t('bagCheck.addCustom')}</h2>
        <label>
          {t('bagCheck.customName')}
          <input type="text" value={customName} onChange={(event) => setCustomName(event.target.value)} placeholder={t('bagCheck.customPlaceholder')} />
        </label>
        <DoseFields value={customDose} onChange={setCustomDose} t={t} />
        <p className="small">{t('bagCheck.customNote')}</p>
        <button type="submit" className="button secondary" disabled={!customName.trim()}>{t('bagCheck.addCustomBtn')}</button>
      </form>
    </div>

    {pendingDuplicate && (
      <aside className="attention-strip" role="alert">
        <p>{t('bagCheck.duplicatePrompt', { name: pendingDuplicate.brandName })}</p>
        <div className="medicine-actions">
          <button type="button" className="button secondary" onClick={() => setPendingDuplicate(null)}>{t('bagCheck.keepOne')}</button>
          <button type="button" className="button" onClick={() => addEntry(pendingDuplicate, true)}>{t('bagCheck.addSecond')}</button>
        </div>
      </aside>
    )}

    <section className="surface-panel form-stack">
      <div className="section-heading">
        <h2>{t('bagCheck.currentBag', { count: bag.length })}</h2>
        {bag.length > 0 && <button type="button" className="button secondary" onClick={() => setBag([])}>{t('bagCheck.clear')}</button>}
      </div>
      {bag.length === 0 ? <p className="empty-note">{t('bagCheck.empty')}</p> : (
        <ul className="hairline-list">
          {bag.map((item) => (
            <li key={item.id} className="hairline-row">
              <div className="row-body">
                <strong>{item.brandName}</strong>
                <span className="row-sub">{item.resolvedDrugId ? t('bagCheck.knownItem') : t('bagCheck.unknownItem')}</span>
              </div>
              <button type="button" className="button secondary" onClick={() => setBag((prev) => prev.filter((row) => row.id !== item.id))}>{t('flow.remove')}</button>
            </li>
          ))}
        </ul>
      )}
    </section>

    {loadFailed && <p role="alert">{t('bagCheck.loadError')}</p>}
    {data && !ready && <p role="alert">{t('bagCheck.cannotCompare')}</p>}

    {result && <section className="surface-panel form-stack" aria-live="polite">
      <h2>{t('bagCheck.warningsTitle')}</h2>
      {!result.warnings.length && <p className="empty-note">{t('bagCheck.noWarnings')}</p>}
      {result.warnings.map((warning, index) => (
        <article className="finding-item level-soon" key={warning.type + index}>
          <p><strong><span aria-hidden="true">! </span>{t('bagCheck.' + warning.messageKey.replace('check.', 'w_'), warning.values)}</strong></p>
          <p className="small">{warning.medicineIds.map(nameOf).join(', ')}</p>
          <p className="small">{t('bagCheck.whySource', { source: warning.source })} · {t('bagCheck.whyUnverified')}</p>
        </article>
      ))}

      <h2>{t('bagCheck.uncheckedTitle')}</h2>
      <ul className="hairline-list">
        {result.notes.map((note, index) => (
          <li key={index} className="hairline-row">
            <div className="row-body">
              {note.medicineId !== undefined && <strong>{nameOf(note.medicineId)}</strong>}
              <span className="row-sub">{noteText(note.messageKey)}</span>
            </div>
          </li>
        ))}
      </ul>
      {!result.notes.length && <p className="empty-note">{t('bagCheck.noNotes')}</p>}
    </section>}

    {data?.patient && <section className="surface-panel form-stack">
      <h2>{t('bagCheck.comparedWith', { count: data.saved.length })}</h2>
      <ul className="hairline-list">
        {data.saved.map((item) => <li key={item.id} className="hairline-row">{nameOf(item.id)}</li>)}
      </ul>
    </section>}
  </section>;
}
