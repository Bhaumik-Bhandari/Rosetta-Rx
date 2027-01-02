import { describe, expect, it } from 'vitest';
import { runChecks } from '../runChecks.js';

// Fictional test data only.
const drug = (drugId, extra = {}) => ({
  drugId, brand: 'Brand ' + drugId, aliases: [], salts: [{ salt: 'TestDrugA', strengthMg: 50 }],
  maxDailyMgBySalt: { TestDrugA: 100 }, source: 'FICTIONAL', verified: true, ...extra
});
const kb = { drugs: [drug('one'), drug('two'), drug('raw', { verified: false })], interactions: [] };
const adult = { dob: '1980-01-01', allergies: [] };
const med = (id, extra = {}) => ({
  id, resolvedDrugId: 'one', salts: [{ salt: 'TestDrugA', strengthMg: 50 }],
  dose: { perTakeCount: 1, timesPerDay: 1, asNeeded: false }, status: 'active', readStatus: 'confirmed', ...extra
});
const types = (result) => result.warnings.map((w) => w.type);
const keys = (result) => result.notes.map((n) => n.messageKey);

describe('runChecks', () => {
  it('labels an unreviewed interaction without hiding the finding', () => {
    const other = drug('other', { salts: [{ salt: 'TestDrugB', strengthMg: 1 }], maxDailyMgBySalt: { TestDrugB: 100 } });
    const data = { drugs: [...kb.drugs, other], interactions: [
      { a: 'TestDrugA', b: 'TestDrugB', severity: 'severe', source: 'FICTIONAL', verified: false },
    ] };
    const result = runChecks(adult, [med('a'), med('b', { resolvedDrugId: 'other', salts: other.salts })], data);
    expect(types(result)).toContain('interaction');
    expect(result.notes).toContainEqual({ medicineId: 'a', messageKey: 'check.unreviewedData' });
    expect(result.coverage).toMatchObject({ a: 'partly_checked', b: 'partly_checked' });
  });

  it('warns when two brands share an ingredient', () => {
    const result = runChecks(adult, [med('a'), med('b', { resolvedDrugId: 'two' })], kb);
    expect(types(result)).toEqual(['duplicate']);
    expect(result.warnings[0].medicineIds).toEqual(['a', 'b']);
  });

  it('does not warn at exactly the limit, and warns above it', () => {
    const at = (mg) => runChecks(adult, [med('a', { salts: [{ salt: 'TestDrugA', strengthMg: mg }] })], kb);
    expect(types(at(100))).toEqual([]);
    expect(types(at(101))).toEqual(['daily_limit']);
    expect(at(101).warnings[0].source).toBe('FICTIONAL');
  });

  it('says cannot calculate for as-needed without maximum doses', () => {
    const result = runChecks(adult, [med('a', { dose: { perTakeCount: 1, timesPerDay: 0, asNeeded: true } })], kb);
    expect(keys(result)).toContain('check.cannotCalculate');
    expect(result.coverage.a).toBe('partly_checked');
  });

  it('ignores stopped medicines and keeps unsure ones', () => {
    const result = runChecks(adult, [med('a', { status: 'stopped' }), med('b', { status: 'unsure' })], kb);
    expect(Object.keys(result.coverage)).toEqual(['b']);
    expect(types(result)).toEqual([]);
  });

  it('marks an unknown medicine not_checked', () => {
    const result = runChecks(adult, [med('a', { resolvedDrugId: undefined, salts: [] })], kb);
    expect(result.coverage.a).toBe('not_checked');
  });

  it('gives checked only for complete, reviewed data', () => {
    const result = runChecks(adult, [med('a'), med('b', { resolvedDrugId: 'raw' }),
      med('c', { resolvedDrugId: undefined })], kb);
    expect(result.coverage).toEqual({ a: 'checked', b: 'partly_checked', c: 'partly_checked' });
  });

  it.each([
    [{ dob: `${new Date().getUTCFullYear() - 10}-01-01` }, 'check.limitsSkippedUnder18'],
    [{}, 'check.limitsSkippedAgeUnknown']
  ])('skips limits and says so', (patient, key) => {
    const result = runChecks(patient, [med('a', { salts: [{ salt: 'TestDrugA', strengthMg: 500 }] })], kb);
    expect(types(result)).toEqual([]);
    expect(keys(result)).toContain(key);
    expect(result.coverage.a).toBe('partly_checked');
  });

  it('finds an interaction in either order', () => {
    const data = { ...kb, interactions: [{ a: 'TestDrugB', b: 'TestDrugA', severity: 'severe', source: 'FICTIONAL' }] };
    const other = med('b', { resolvedDrugId: undefined, salts: [{ salt: 'TestDrugB', strengthMg: 1 }] });
    expect(types(runChecks(adult, [med('a'), other], data))).toEqual(['interaction']);
  });

  it('warns on a matching allergy and notes an unknown one', () => {
    const result = runChecks({ ...adult, allergies: ['TestDrugA', 'Mystery'] }, [med('a')], kb);
    expect(types(result)).toEqual(['allergy']);
    expect(keys(result)).toContain('check.unknownAllergy');
    expect(result.coverage.a).toBe('partly_checked');
  });

  it('does not mark a medicine checked when its strength differs from the product', () => {
    const result = runChecks(adult, [med('a', { salts: [{ salt: 'TestDrugA', strengthMg: 60 }] })], kb);
    expect(result.coverage.a).toBe('partly_checked');
    expect(keys(result)).toContain('check.differsFromProduct');
  });

  it('keeps the duplicate warning when a strength is missing', () => {
    const result = runChecks(adult, [med('a'), med('b', { salts: [{ salt: 'TestDrugA' }] })], kb);
    expect(types(result)).toContain('duplicate');
    expect(keys(result)).toContain('check.cannotCalculate');
    expect(result.coverage.b).toBe('partly_checked');
  });

  it('finds the same interaction with the medicines swapped', () => {
    const data = { ...kb, interactions: [{ a: 'TestDrugB', b: 'TestDrugA', severity: 'severe', source: 'FICTIONAL' }] };
    const other = med('b', { resolvedDrugId: undefined, salts: [{ salt: 'TestDrugB', strengthMg: 1 }] });
    expect(types(runChecks(adult, [other, med('a')], data))).toEqual(['interaction']);
  });

  it('does not change its inputs', () => {
    const input = { patient: adult, items: [med('a'), med('b')], kb };
    const before = globalThis.structuredClone(input);
    runChecks(input.patient, input.items, input.kb);
    expect(input).toEqual(before);
  });

  it('never passes a brand-name allergy silently', () => {
    const result = runChecks({ ...adult, allergies: ['Brand one'] }, [med('a')], kb);
    expect(keys(result)).toContain('check.unknownAllergy');
    expect(result.coverage.a).toBe('partly_checked');
  });

  const row = (name, classIds, extra = {}) => ({
    id: name, name, classIds, source: 'FICTIONAL', reviewedBy: 'Fictional Reviewer', reviewedOn: '2027-01-01', ...extra
  });
  const withRows = (...ingredients) => ({ ...kb, ingredients });
  const allergic = (text) => ({ ...adult, allergies: [text] });

  it('matches a class allergy to its ingredient', () => {
    const result = runChecks(allergic('TestClass'), [med('a')], withRows(row('TestDrugA', ['TestClass'])));
    expect(types(result)).toEqual(['allergy']);
    expect(keys(result)).not.toContain('check.unknownAllergy');
  });

  it('notes an unknown allergy when class data is loaded', () => {
    const result = runChecks(allergic('Mystery'), [med('a')], withRows(row('TestDrugA', ['TestClass'])));
    expect(keys(result)).toContain('check.unknownAllergy');
  });

  it('does not pass a class allergy when class data is missing or unreviewed', () => {
    const other = row('TestDrugB', ['TestClass']);
    for (const mine of [row('TestDrugA', []), row('TestDrugA', ['OtherClass'], { reviewedBy: undefined })]) {
      const result = runChecks(allergic('TestClass'), [med('a')], withRows(mine, other));
      expect(keys(result)).toContain('check.cannotCheckAllergy');
      expect(result.coverage.a).toBe('partly_checked');
    }
  });
});

