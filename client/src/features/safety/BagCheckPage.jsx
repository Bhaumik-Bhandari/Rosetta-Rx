/**
 * @file client/src/features/safety/BagCheckPage.jsx - Temporary offline medicine bag checker without modifying saved prescriptions.
 * @explain Lets patients add demo brands or unknown manual items into a temporary bag (persisted locally for pause/resume), asks before duplicating an identical box, and runs the offline safety engine to preview findings and unchecked items without saving.
 * @dependsOn db/repos/kb.js, engine/index.js, MedicineReport.jsx, react-i18next
 * @usedBy app/routes.jsx
 * @contract SafetyReport
 * @status real
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getSession } from '../../auth/session.js';
import { getActivePatientId } from '../../db/repos/familyProfiles.js';
import { getPatient } from '../../db/repos/patients.js';
import { listDrugs, listInteractions } from '../../db/repos/kb.js';
import { buildSafetyReport } from '../../engine/index.js';
import { MedicineReport } from './MedicineReport.jsx';
import { db } from '../../db/db.js';
import { BagScanner } from './BagScanner.jsx';
import { makeBagItem, sameBagProduct } from './bagCheck.js';

export function BagCheckPage() {
  const { t } = useTranslation();
  const [drugs, setDrugs] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [patient, setPatient] = useState(null);
  const [bag, setBag] = useState([]);
  const [bagKey, setBagKey] = useState('');
  const [patientId, setPatientId] = useState('');
  const [query, setQuery] = useState('');
  const [selectedDrugId, setSelectedDrugId] = useState('');
  const [customName, setCustomName] = useState('');
  const [pendingDuplicate, setPendingDuplicate] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const [drugRows, interactionRows, session] = await Promise.all([listDrugs(), listInteractions(), getSession()]);
      const patientId = session ? await getActivePatientId(session) : null;
      const pat = patientId ? await getPatient(patientId) : null;
      const key = session?.user?.id ? ['bagCheck', session.user.id, patientId || 'none'].join(':') : '';
      const saved = key ? await db.meta.get(key) : null;
      if (!active) return;
      setPatientId(pat?.id || '');
      setBag(Array.isArray(saved?.value) ? saved.value : []);
      setBagKey(key);
      setDrugs(drugRows);
      setInteractions(interactionRows);
      setPatient(pat || null);
      if (drugRows[0]?.drugId) setSelectedDrugId(drugRows[0].drugId);
    }
    load().catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (bagKey) db.meta.put({ key: bagKey, value: bag }).catch(() => {});
  }, [bag, bagKey]);

  const filteredDrugs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drugs.slice(0, 25);
    return drugs.filter((drug) => drug.brand.toLowerCase().includes(q) || (drug.salts || []).some((s) => s.salt.toLowerCase().includes(q))).slice(0, 25);
  }, [drugs, query]);

  function addEntry(entry, allowDuplicate = false) {
    if (!bagKey) return;
    const match = bag.find((item) => sameBagProduct(item, entry));
    if (match && !allowDuplicate) {
      setPendingDuplicate(entry);
      return;
    }
    setBag((prev) => [...prev, entry]);
    setPendingDuplicate(null);
    setCustomName('');
  }

  function addSelectedDrug(event) {
    event.preventDefault();
    const drug = filteredDrugs.find((item) => item.drugId === selectedDrugId);
    if (!drug) return;
    addEntry(makeBagItem(drug.brand, drug));
  }

  function addUnknownItem(event) {
    event.preventDefault();
    const name = customName.trim();
    if (!name) return;
    addEntry(makeBagItem(name));
  }

  const previewRecord = useMemo(() => ({ id: 'bag-preview', items: bag, status: 'draft' }), [bag]);
  const report = useMemo(
    () => (bag.length ? buildSafetyReport([previewRecord], patient || { allergies: [] }, { drugs, interactions }) : null),
    [bag.length, previewRecord, patient, drugs, interactions],
  );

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
          <input type="search" value={query} onChange={(event) => {
            setQuery(event.target.value); setSelectedDrugId('');
          }} placeholder={t('bagCheck.searchPlaceholder')} />
        </label>
        <label>
          {t('bagCheck.chooseBrand')}
          <select value={selectedDrugId} onChange={(event) => setSelectedDrugId(event.target.value)}>
            <option value="">Choose a product</option>
            {filteredDrugs.map((drug) => <option key={drug.drugId} value={drug.drugId}>{drug.brand}</option>)}
          </select>
        </label>
        <button type="submit" className="button" disabled={!filteredDrugs.some((drug) => drug.drugId === selectedDrugId)}>{t('bagCheck.addBtn')}</button>
      </form>

      <form className="surface-panel form-stack" onSubmit={addUnknownItem}>
        <h2>{t('bagCheck.addCustom')}</h2>
        <label>
          {t('bagCheck.customName')}
          <input type="text" value={customName} onChange={(event) => setCustomName(event.target.value)} placeholder={t('bagCheck.customPlaceholder')} />
        </label>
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

    {report && <MedicineReport records={[previewRecord]} drugs={drugs} report={report} />}
  </section>;
}
