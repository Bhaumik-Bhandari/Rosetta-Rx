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
