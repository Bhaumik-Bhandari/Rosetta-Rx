/**
 * @file client/src/engine/__tests__/engine.test.js - Checks the demo engine against the supplied cases.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain These tests use only the illustrative knowledge-base rows from the brief. They show how the pure functions report duplicate totals, interactions, allergies, and spacing for review.
 * @dependsOn engine/index.js and generated demo JSON
 * @usedBy Vitest
 * @contract task brief sections 8.4 and 9.2
 * @status STUB v0 - owner C will deepen; keep exports
 * @nextOwner C
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolveItem, parseFrequency, findDuplicates, findInteractions, findAllergyHits, buildSchedule, buildSafetyReport } from '../index.js';

const load = (name) => JSON.parse(readFileSync(new URL(`../../../public/data/${name}.json`, import.meta.url), 'utf8'));
const kb = { drugs: load('drugs'), interactions: load('interactions') };
function item(drugId, id, timesPerDay = 1, perTakeCount = 1) {
  const drug = kb.drugs.find((row) => row.drugId === drugId);
  return { id, resolvedDrugId: drugId, brandName: drug.brand, salts: drug.salts, dose: { timesPerDay, perTakeCount }, readStatus: 'confirmed' };
}

describe('demo engine', () => {
  it('resolves exact aliases and parses only supported frequencies', () => {
    expect(resolveItem(' Fever Ease ', kb)?.drugId).toBe('demo-001');
    expect(resolveItem('unknown', kb)).toBeNull();
    expect(parseFrequency('BD x 5 days')).toMatchObject({ timesPerDay: 2, durationDays: 5 });
    expect(parseFrequency('1-0-1')).toMatchObject({ perTakeCount: 1, slots: ['morning', 'night'] });
    expect(parseFrequency('unclear')).toBeNull();
  });

  it('reports the illustrative duplicate total', () => {
    const items = [item('demo-001', 'a', 4, 2), item('demo-002', 'b', 2)];
    expect(findDuplicates(items, { dob: '1980-01-01' }, kb)).toContainEqual(expect.objectContaining({ salt: 'paracetamol', totalDailyMg: 4650, limitMg: 4000, exceedsLimit: true }));
  });

  it('flags the supplied severe pair and allergy example', () => {
    const items = [item('demo-007', 'a'), item('demo-008', 'b')];
    expect(findInteractions(items, kb)[0].severity).toBe('severe');
    const allergyItem = item('demo-004', 'c');
    expect(findAllergyHits([allergyItem], { allergies: ['amoxicillin'] })).toEqual([{ allergen: 'amoxicillin', itemId: 'c' }]);
    expect(buildSafetyReport([{ items }], {}, kb)).toMatchObject({ overallSeverity: 'severe', needsReview: true });
  });

  it('reports spacing or an unresolved reason for the supplied pair', () => {
    const items = [item('demo-006', 'a', 2), item('demo-005', 'b', 3)];
    const hits = findInteractions(items, kb);
    const result = buildSchedule(items, hits);
    expect(hits[0].spacingHours).toBe(2);
    expect(result.schedule.length + result.unresolved.length).toBeGreaterThan(0);
    expect(result.unresolved.every((entry) => Boolean(entry.reason))).toBe(true);
  });
});
