/**
 * @file client/src/features/timeline/__tests__/doseHistory.test.js - Checks local history grouping.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The tests cover calendar boundaries and missing saved names.
 * @dependsOn doseHistory.js and Vitest
 * @usedBy client tests
 * @contract DoseLog
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { groupDoseHistory } from '../doseHistory.js';

const day = (offset, hour = 8) => new Date(2026, 11, 21 + offset, hour).toISOString();
const log = (id, offset, status = 'taken') => ({
  id, patientId: 'patient', prescriptionId: 'rx', itemId: 'item', scheduledFor: day(offset), status,
});
const records = [{ id: 'rx', items: [{ id: 'item', brandName: 'FeverEase' }] }];

describe('dose history', () => {
  it('groups recorded actions by scheduled day and includes the first day of the window', () => {
    const groups = groupDoseHistory([log('today', 0), log('first', -6), log('old', -7), log('future', 1)], records, new Date(2026, 11, 21, 12), 7);
    expect(groups.map((group) => group.entries[0].log.id)).toEqual(['today', 'first']);
    expect(groups[0].entries[0].name).toBe('FeverEase');
  });

  it('handles missing records and ignores invalid dates and unknown statuses', () => {
    const groups = groupDoseHistory([log('missing', 0), { ...log('bad', 0), scheduledFor: 'invalid' }, log('other', 0, 'unknown')], [], new Date(2026, 11, 21, 12), 30);
    expect(groups).toHaveLength(1);
    expect(groups[0].entries).toHaveLength(1);
    expect(groups[0].entries[0].name).toBe('');
  });
});
