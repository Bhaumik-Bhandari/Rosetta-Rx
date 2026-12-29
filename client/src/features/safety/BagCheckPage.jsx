/**
 * @file client/src/features/safety/BagCheckPage.jsx - Temporary offline medicine bag checker without modifying saved prescriptions.
 * @owner A (interim; nextOwner C/D)
 * @author A (written with AI assistance)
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

const BAG_KEY = 'rosetta_bag_check_v1';

function loadBag() {
  try {
    const raw = globalThis.localStorage?.getItem(BAG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function BagCheckPage() {
  const { t } = useTranslation();
  const [drugs, setDrugs] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [patient, setPatient] = useState(null);
  const [bag, setBag] = useState(loadBag);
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
      if (!active) return;
      setDrugs(drugRows);
      setInteractions(interactionRows);
      setPatient(pat || null);
      if (drugRows[0]?.drugId) setSelectedDrugId(drugRows[0].drugId);
    }
    load().catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    try { globalThis.localStorage?.setItem(BAG_KEY, JSON.stringify(bag)); } catch { /* ignore quota errors */ }
  }, [bag]);

  const filteredDrugs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drugs.slice(0, 25);
    return drugs.filter((drug) => drug.brand.toLowerCase().includes(q) || (drug.salts || []).some((s) => s.salt.toLowerCase().includes(q))).slice(0, 25);
  }, [drugs, query]);

  function addEntry(entry, allowDuplicate = false) {
    const match = bag.find((item) => item.brandName.toLowerCase() === entry.brandName.toLowerCase());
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
    const drug = drugs.find((item) => item.drugId === selectedDrugId) || filteredDrugs[0];
    if (!drug) return;
    addEntry({
      id: `bag-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      rawText: drug.brand,
      brandName: drug.brand,
      resolvedDrugId: drug.drugId,
      salts: drug.salts || [],
      dose: { perTakeCount: 1, timesPerDay: 2, pattern: ['morning', 'night'], asNeeded: false },
      readStatus: 'confirmed',
    });
  }

  function addUnknownItem(event) {
    event.preventDefault();
    const name = customName.trim();
    if (!name) return;
    addEntry({
      id: `bag-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      rawText: name,
      brandName: name,
      salts: [],
      dose: { perTakeCount: 1, timesPerDay: 1, pattern: ['morning'], asNeeded: false },
      readStatus: 'confirmed',
    });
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

    <div className="split-panels">
      <form className="surface-panel form-stack" onSubmit={addSelectedDrug}>
        <h2>{t('bagCheck.addKnown')}</h2>
        <label>
          {t('bagCheck.search')}
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('bagCheck.searchPlaceholder')} />
        </label>
        <label>
          {t('bagCheck.chooseBrand')}
          <select value={selectedDrugId} onChange={(event) => setSelectedDrugId(event.target.value)}>
            {filteredDrugs.map((drug) => <option key={drug.drugId} value={drug.drugId}>{drug.brand}</option>)}
          </select>
        </label>
        <button type="submit" className="button" disabled={!filteredDrugs.length}>{t('bagCheck.addBtn')}</button>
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
