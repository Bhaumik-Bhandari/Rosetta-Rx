import { describe, expect, it } from 'vitest';
import { findDuplicates } from '../duplicates.js';
import { buildSafetyReport } from '../safetyReport.js';

const kb = {
  drugs: [
    {
      drugId: 'test-a',
      brand: 'TestBrandOne',
      salts: [{ salt: 'TestDrugA', strengthMg: 50 }],
      maxDailyMgBySalt: { testdruga: 100 },
      source: 'FICTIONAL TEST DATA',
      verified: false
    },
    {
      drugId: 'test-b',
      brand: 'TestBrandTwo',
      salts: [{ salt: 'TestDrugA', strengthMg: 51 }],
      maxDailyMgBySalt: { testdruga: 100 },
      source: 'FICTIONAL TEST DATA',
      verified: false
    }
  ],
  interactions: []
};

const adult = {
  dob: '1980-01-01',
  allergies: []
};

function makeItem(id, drugId, strengthMg, overrides = {}) {
  return {
    id,
    resolvedDrugId: drugId,
    salts: [{ salt: 'TestDrugA', strengthMg }],
    dose: {
      perTakeCount: 1,
      timesPerDay: 1,
      pattern: ['morning'],
      asNeeded: false
    },
    readStatus: 'confirmed',
    ...overrides
  };
}

describe('C - duplicate and daily total checks', () => {
  it('detects a shared ingredient at the limit', () => {
    const items = [
      makeItem('a', 'test-a', 50),
      makeItem('b', 'test-a', 50)
    ];

    expect(findDuplicates(items, adult, kb)).toEqual([
      expect.objectContaining({
        salt: 'testdruga',
        totalDailyMg: 100,
        limitMg: 100,
        exceedsLimit: false,
        items: ['a', 'b']
      })
    ]);
  });

  it('flags a total above the limit', () => {
    const items = [
      makeItem('a', 'test-a', 50),
      makeItem('b', 'test-b', 51)
    ];

    expect(findDuplicates(items, adult, kb)[0]).toMatchObject({
      totalDailyMg: 101,
      exceedsLimit: true
    });
  });

  it('multiplies strength by units and frequency', () => {
    const item = makeItem('a', 'test-a', 50, {
      dose: {
        perTakeCount: 2,
        timesPerDay: 2,
        asNeeded: false
      }
    });

    expect(findDuplicates([item], adult, kb)[0]).toMatchObject({
      totalDailyMg: 200,
      exceedsLimit: true
    });
  });

  it('reports missing dose information', () => {
    const item = makeItem('a', 'test-a', 50, {
      dose: { asNeeded: false }
    });

    const report = buildSafetyReport(
      [{ items: [item] }],
      adult,
      kb
    );

    expect(report.needsReview).toBe(true);

    expect(report.unresolved).toContainEqual({
      itemId: 'a',
      reason: expect.stringContaining('Cannot calculate')
    });
  });

  it('does not calculate an as-needed daily total', () => {
    const item = makeItem('a', 'test-a', 50, {
      dose: {
        perTakeCount: 1,
        timesPerDay: 0,
        asNeeded: true
      }
    });

    const report = buildSafetyReport(
      [{ items: [item] }],
      adult,
      kb
    );

    expect(report.duplicates).toEqual([]);
    expect(report.schedule).toEqual([]);
    expect(report.needsReview).toBe(true);
  });

  it('excludes stopped medicines', () => {
    const items = [
      makeItem('a', 'test-a', 50),
      makeItem('b', 'test-b', 51, { status: 'stopped' })
    ];

    const report = buildSafetyReport(
      [{ items }],
      adult,
      kb
    );

    expect(report.duplicates).toEqual([]);
    expect(report.schedule.every(
      (row) => row.itemId !== 'b'
    )).toBe(true);
  });

  it('skips adult limits for a minor', () => {
    const patient = {
      dob: `${new Date().getUTCFullYear() - 10}-01-01`,
      allergies: []
    };

    const items = [
      makeItem('a', 'test-a', 50),
      makeItem('b', 'test-b', 51)
    ];

    const report = buildSafetyReport(
      [{ items }],
      patient,
      kb
    );

    expect(report.duplicates[0].exceedsLimit).toBe(false);
    expect(report.duplicates[0].limitMg).toBeUndefined();

    expect(report.unresolved).toContainEqual({
      itemId: 'a',
      reason: expect.stringContaining('Adult demo limit checks')
    });
  });

  it('marks unknown medicines for review', () => {
    const item = makeItem('a', 'unknown', 50, {
      salts: []
    });

    const report = buildSafetyReport(
      [{ items: [item] }],
      adult,
      kb
    );

    expect(report.needsReview).toBe(true);

    expect(report.unresolved).toContainEqual({
      itemId: 'a',
      reason: expect.stringContaining('knowledge-base match')
    });
  });
});

describe('duplicate and limit warnings with a missing dose', () => {
  const missing = () => makeItem('b', 'test-a', 50, { dose: { asNeeded: false } });
  const run = (mg) => findDuplicates([makeItem('a', 'test-a', mg), missing()], adult, kb);

  it('still reports the duplicate', () => {
    expect(run(50)).toEqual([expect.objectContaining({
      items: ['a', 'b'], totalDailyMg: 50, exceedsLimit: false, incomplete: true
    })]);
  });

  it('warns when the known part is already above the limit', () => {
    expect(run(150)[0]).toMatchObject({ totalDailyMg: 150, exceedsLimit: true, incomplete: true });
  });

  it('keeps the cannot-calculate note and marks the report severe', () => {
    const items = [makeItem('a', 'test-a', 150), missing()];
    const report = buildSafetyReport([{ items }], adult, kb);
    expect(report.overallSeverity).toBe('severe');
    expect(report.unresolved).toContainEqual({ itemId: 'b', reason: expect.stringContaining('Cannot calculate') });
  });
});
