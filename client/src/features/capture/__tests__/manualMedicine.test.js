import { describe, expect, it } from 'vitest';
import { makeManualMedicine } from '../manualMedicine.js';
import { buildSafetyReport } from '../../../engine/index.js';

const form = { name: 'Unknown demo', frequency: 'OD', ingredient: 'TestDrugA', strength: '50',
  units: '2', maxDoses: '', status: 'unsure', food: 'any' };
describe('manual medicine entry', () => {
  it('accepts unknown products and user-entered ingredients', () => {
    const item = makeManualMedicine(form, 'a');
    expect(item.resolvedDrugId).toBeUndefined();
    expect(item.salts).toEqual([{ salt: 'TestDrugA', strengthMg: 50 }]);
    expect(item.status).toBe('unsure');
    expect(buildSafetyReport([{ items: [{ ...item, readStatus: 'confirmed' }] }], {}, {}).needsReview).toBe(true);
  });
  it('rejects invalid fields', () => {
    expect(makeManualMedicine({ ...form, units: '0' }, 'a')).toBeNull();
    expect(makeManualMedicine({ ...form, strength: '-1' }, 'a')).toBeNull();
    expect(makeManualMedicine({ ...form, status: '' }, 'a')).toBeNull();
  });
  it('records an as-needed maximum', () => {
    const item = makeManualMedicine({ ...form, frequency: 'PRN', maxDoses: '3' }, 'a');
    expect(item.dose.maxDosesPerDay).toBe(3);
    expect(item.dose.asNeeded).toBe(true);
  });
});

describe('structured manual entry', () => {
  it('orders selected slots and records multiple ingredients', () => {
    const item = makeManualMedicine({ ...form, frequency: '', slots: ['night', 'morning'],
      ingredients: [{ name: 'TestDrugA', strength: '50' }, { name: 'TestDrugB', strength: '25' }] }, 'b');
    expect(item.dose.pattern).toEqual(['morning', 'night']);
    expect(item.dose.timesPerDay).toBe(2);
    expect(item.salts).toEqual([{ salt: 'TestDrugA', strengthMg: 50 }, { salt: 'TestDrugB', strengthMg: 25 }]);
  });
  it('rejects invalid slots and duplicate or incomplete ingredients', () => {
    expect(makeManualMedicine({ ...form, slots: ['midnight'] }, 'b')).toBeNull();
    expect(makeManualMedicine({ ...form, ingredients: [{ name: 'A' }, { name: 'a' }] }, 'b')).toBeNull();
    expect(makeManualMedicine({ ...form, ingredients: [{ name: '', strength: '5' }] }, 'b')).toBeNull();
  });
  it('keeps as-needed medicines out of scheduled slots', () => {
    const item = makeManualMedicine({ ...form, frequency: 'PRN', slots: ['morning'], maxDoses: '3' }, 'b');
    expect(item.dose.pattern).toEqual([]);
    expect(item.dose.maxDosesPerDay).toBe(3);
    expect(makeManualMedicine({ ...form, frequency: 'PRN', maxDoses: '25' }, 'b')).toBeNull();
  });
});
