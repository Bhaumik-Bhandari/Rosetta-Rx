/**
 * @file client/src/features/records/__tests__/comparePrescriptions.test.js - Checks comparison of saved prescriptions.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The tests cover added, removed and changed lines. The test protects the patient records workflow.
 * @dependsOn Vitest and the patient records modules
 * @usedBy client test command
 * @contract Change and Prescription
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { comparePrescriptions } from '../comparePrescriptions.js';

describe('comparePrescriptions', () => {
  it('reports added, removed and changed lines without modifying the originals', () => {
    const previous = { items: [
      { resolvedDrugId: 'a', rawText: 'A', dose: { timesPerDay: 1 } },
      { resolvedDrugId: 'b', rawText: 'B' },
    ] };
    const current = { items: [
      { resolvedDrugId: 'a', rawText: 'A', dose: { timesPerDay: 2 } },
      { resolvedDrugId: 'c', rawText: 'C' },
    ] };
    const result = comparePrescriptions(previous, current);
    expect(result.added).toEqual([current.items[1]]);
    expect(result.removed).toEqual([previous.items[1]]);
    expect(result.changed).toEqual([{ before: previous.items[0], after: current.items[0] }]);
    expect(previous.items).toHaveLength(2);
  });
  it('handles the first prescription', () => {
    const item = { rawText: 'A' };
    expect(comparePrescriptions(null, { items: [item] })).toEqual({ added: [item], removed: [], changed: [] });
  });
});