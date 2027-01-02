import { describe, it, expect } from 'vitest';
import { buildSafetyReport } from '../safetyReport.js';
import { findDuplicates, patientAge } from '../duplicates.js';
import { findInteractions, findAllergyHits } from '../interactions.js';
import { buildSchedule } from '../scheduler.js';

const kb = {
  drugs: [{ drugId: 'a', maxDailyMgBySalt: { testdruga: 100 } },
    { drugId: 'b', maxDailyMgBySalt: { testdrugb: 100 } }],
  interactions: [{ a: 'TestDrugA', b: 'TestDrugB', severity: 'moderate',
    mechanism: 'Fictional test', source: 'FICTIONAL', spacingHours: 2 }]
};
const item = (id, salt = 'TestDrugA', extra = {}) => ({
  id, resolvedDrugId: salt === 'TestDrugA' ? 'a' : 'b', brandName: 'TestBrand',
  salts: [{ salt, strengthMg: 50 }],
  dose: { perTakeCount: 1, timesPerDay: 1, pattern: ['morning'], asNeeded: false },
  readStatus: 'confirmed', ...extra
});
const adult = { dob: '1980-01-01', allergies: [] };

describe('coverage and scheduling', () => {
  it('reports repeated ingredients even when a total is incomplete', () => {
    const report = buildSafetyReport([{ items: [item('1'), item('2', 'TestDrugA', { dose: {} })] }], adult, kb);
    expect(report.duplicates).toEqual([expect.objectContaining({ items: ['1', '2'], totalDailyMg: 50, incomplete: true, exceedsLimit: false })]);
    expect(report.unresolved.some((note) => note.reason.includes('Repeated ingredient'))).toBe(true);
    expect(report.needsReview).toBe(true);
  });
  it('does not apply adult limits when age is unknown or below 18', () => {
    const items = [item('1'), item('2'), item('3')];
    for (const patient of [{}, { dob: 'invalid' }, { dob: '2020-01-01' }]) {
      expect(findDuplicates(items, patient, kb)[0].limitMg).toBeUndefined();
      expect(buildSafetyReport([{ items }], patient, kb).needsReview).toBe(true);
    }
    expect(patientAge({ dob: '2008-01-02' }, new Date('2026-01-01T00:00:00Z'))).toBe(17);
    expect(patientAge({ dob: '2020-02-31' })).toBeNull();
  });
  it('matches interaction pairs in either order without duplicates', () => {
    const items = [item('1'), item('2', 'TestDrugB')];
    expect(findInteractions(items, kb)).toHaveLength(1);
    expect(findInteractions([...items].reverse(), kb)).toHaveLength(1);
    expect(findInteractions([items[0], { ...items[1], status: 'stopped' }], kb)).toEqual([]);
  });
  it('matches trimmed allergy names and reports unknown allergy text', () => {
    expect(findAllergyHits([item('1')], { allergies: [' testdruga '] })).toEqual([{ allergen: 'testdruga', itemId: '1' }]);
    const report = buildSafetyReport([{ items: [item('1')] }], { ...adult, allergies: ['UnknownTest'] }, kb);
    expect(report.unresolved.some((note) => note.reason.includes('allergies'))).toBe(true);
  });
  it('does not emit conflicting or duplicate time slots', () => {
    const items = [item('1'), item('2', 'TestDrugB')];
    const hits = [{ itemIds: ['2', '1'], spacingHours: 25 }];
    const result = buildSchedule(items, hits);
    expect(result.schedule.filter((row) => row.itemId === '2')).toEqual([]);
    expect(result.unresolved).toHaveLength(2);
    const four = buildSchedule([item('3', 'TestDrugA', { dose: { timesPerDay: 4 } })], []);
    expect(new Set(four.schedule.map((row) => row.slot)).size).toBe(4);
  });
  it('rejects inconsistent frequency patterns', () => {
    const result = buildSchedule([item('1', 'TestDrugA', { dose: { timesPerDay: 2, pattern: ['morning', 'morning'] } })], []);
    expect(result.schedule).toEqual([]);
    expect(result.unresolved).toHaveLength(1);
  });
});
