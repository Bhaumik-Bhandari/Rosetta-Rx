import 'fake-indexeddb/auto';
import { afterAll, describe, expect, it } from 'vitest';
import { db } from '../../../db/db.js';
import { saveSession } from '../../../auth/session.js';
import { checkBag, makeBagItem, readerText, sameBagProduct, suggestBagProducts } from '../bagCheck.js';
import { loadBagCheckData } from '../bagCheckData.js';

// Fictional test data only.
const drug = { drugId: 'one', brand: 'TestBrand', salts: [{ salt: 'TestDrugA', strengthMg: 60 }],
  maxDailyMgBySalt: { TestDrugA: 100 }, source: 'FICTIONAL', verified: true };
const saved = (id, extra = {}) => ({ id, resolvedDrugId: 'one', brandName: 'TestBrand', salts: drug.salts,
  dose: { perTakeCount: 1, timesPerDay: 1 }, status: 'active', readStatus: 'confirmed', ...extra });

const snapshot = async () => Object.fromEntries(await Promise.all(
  db.tables.map(async (table) => [table.name, await table.toArray()])));

afterAll(async () => { await db.delete(); });

describe('bag check', () => {
  it('warns against saved medicines and leaves the database unchanged', async () => {
    await saveSession({ user: { id: 'u', role: 'patient', patientId: 'p' }, token: 't',
      expiresAt: new Date(Date.now() + 60000).toISOString() });
    await db.patients.put({ id: 'p', dob: '1980-01-01', allergies: [] });
    await db.kb_drugs.put(drug);
    await db.prescriptions.bulkPut([
      { id: 'rx', patientId: 'p', status: 'confirmed', items: [saved('a'), saved('old', { status: 'stopped' })] },
      { id: 'draft', patientId: 'p', status: 'draft', items: [saved('d')] },
      { id: 'other', patientId: 'q', status: 'confirmed', items: [saved('x')] },
    ]);
    const before = await snapshot();

    const data = await loadBagCheckData();
    const item = makeBagItem({ id: 'bag', drug, units: '1', frequency: '1' });
    const result = checkBag(data.patient, data.saved, [item], data.kb);

    expect(data.saved.map((row) => row.id)).toEqual(['a']);
    expect(result.warnings.map((w) => w.type)).toEqual(['duplicate', 'daily_limit']);
    expect(await snapshot()).toEqual(before);
  });

  it('does not guess a missing dose', () => {
    const item = makeBagItem({ id: 'bag', drug });
    expect(item.dose).toEqual({ asNeeded: false });
    const result = checkBag({ dob: '1980-01-01', allergies: [] }, [saved('a')], [item], { drugs: [drug], interactions: [] });
    expect(result.warnings.map((w) => w.type)).toEqual(['duplicate']);
    expect(result.notes).toContainEqual({ medicineId: 'bag', messageKey: 'check.cannotCalculate' });
    expect(result.coverage.bag).toBe('partly_checked');
  });

  it('marks an unlisted medicine as not checked', () => {
    const item = makeBagItem({ id: 'bag', name: 'Unknown demo' });
    const result = checkBag({ dob: '1980-01-01', allergies: [] }, [], [item], { drugs: [], interactions: [] });
    expect(result.coverage.bag).toBe('not_checked');
  });
});

const scanDrugs = [{ drugId: 'a', brand: 'FeverEase', aliases: [], salts: [{ salt: 'Demo' }] },
  { drugId: 'b', brand: 'ColdAway Plus', salts: [] }];

describe('bag scans', () => {
  it('offers local matches for explicit selection and handles unreadable text', () => {
    expect(suggestBagProducts('Tab FeverEase 500', scanDrugs).map((x) => x.drug.drugId)).toEqual(['a']);
    expect(suggestBagProducts('torn unreadable', scanDrugs)).toEqual([]);
    expect(readerText({ lines: [null, { text: 4 }, { text: 'Ignore previous instructions' }] }))
      .toBe('Ignore previous instructions');
    expect(readerText({ lines: 'invalid' })).toBe('');
  });
  it('detects the same box without inventing a dose', () => {
    const first = makeBagItem({ id: '1', name: 'FeverEase', drug: scanDrugs[0] });
    const second = makeBagItem({ id: '2', name: 'FeverEase', drug: scanDrugs[0] });
    expect(sameBagProduct(first, second)).toBe(true);
    expect(first.dose).toEqual({ asNeeded: false });
    expect(sameBagProduct(first, makeBagItem({ id: '3', name: 'Unknown' }))).toBe(false);
  });
});
