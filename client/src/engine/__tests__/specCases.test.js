import { afterEach, describe, expect, it, vi } from 'vitest';
import { runChecks } from '../runChecks.js';
import { makeManualMedicine } from '../../features/capture/manualMedicine.js';

// Fictional test data only. Fills the spec cases that runChecks.test.js does not cover.
const kb = { drugs: [{ drugId: 'one', brand: 'TestBrand', salts: [{ salt: 'TestDrugA', strengthMg: 60 }],
  maxDailyMgBySalt: { TestDrugA: 100 }, source: 'FICTIONAL', verified: true }], interactions: [] };
const adult = { dob: '1980-01-01', allergies: [] };
const aged = (years) => ({ dob: `${new Date().getUTCFullYear() - years}-01-01`, allergies: [] });
const med = (id, extra = {}) => ({ id, resolvedDrugId: 'one', salts: [{ salt: 'TestDrugA', strengthMg: 60 }],
  dose: { perTakeCount: 1, timesPerDay: 1, asNeeded: false }, status: 'active', readStatus: 'confirmed', ...extra });
const types = (result) => result.warnings.map((w) => w.type);
const keys = (result) => result.notes.map((n) => n.messageKey);

describe('spec cases: missing values and boundaries', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('says cannot calculate when units are missing', () => {
    const result = runChecks(adult, [med('a', { dose: { timesPerDay: 1 } })], kb);
    expect(keys(result)).toContain('check.cannotCalculate');
    expect(result.coverage.a).toBe('partly_checked');
  });

  it('skips limits at age 17 and applies them at age 18', () => {
    const items = [med('a', { dose: { perTakeCount: 2, timesPerDay: 1 } })];
    expect(types(runChecks(aged(17), items, kb))).toEqual([]);
    expect(keys(runChecks(aged(17), items, kb))).toContain('check.limitsSkippedUnder18');
    expect(types(runChecks(aged(18), items, kb))).toEqual(['daily_limit']);
  });

  it('includes an unsure medicine in warnings', () => {
    const result = runChecks(adult, [med('a'), med('b', { status: 'unsure' })], kb);
    expect(types(result)).toEqual(['duplicate', 'daily_limit']);
  });

  it('says when a product has no limit', () => {
    const noLimit = { ...kb, drugs: [{ ...kb.drugs[0], maxDailyMgBySalt: {} }] };
    const result = runChecks(adult, [med('a')], noLimit);
    expect(keys(result)).toContain('check.noLimit');
    expect(result.coverage.a).toBe('partly_checked');
  });

  it('allows manual entry and checks when network and AI are off', () => {
    const offline = vi.fn(() => { throw new Error('offline'); });
    vi.stubGlobal('fetch', offline);
    const item = makeManualMedicine({ name: 'Unknown demo', frequency: 'OD', ingredient: 'TestDrugA',
      strength: '50', units: '1', status: 'active' }, 'a');
    const result = runChecks(adult, [{ ...item, readStatus: 'confirmed' }], kb);
    expect(result.coverage.a).toBe('partly_checked');
    expect(offline).not.toHaveBeenCalled();
  });
});
