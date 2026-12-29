/**
 * @file client/src/features/safety/__tests__/medicineCards.test.js - Checks patient report presentation.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The examples use fictional report values. They check labels, wording and grouping without changing the safety engine.
 * @dependsOn medicineCards.js, Vitest
 * @usedBy npm test
 * @contract SafetyReport and Prescription
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { medicineCards, medicineSchedule } from '../medicineCards.js';

describe('patient medicine presentation', () => {
  it('labels saved limits, interactions, spacing and allergy findings', () => {
    const records = [{ id: 'rx', items: [{ id: 'a', rawText: 'Demo line' }], safety: {
      duplicates: [{ salt: 'demo ingredient', totalDailyMg: 12, limitMg: 10, exceedsLimit: true }],
      interactions: [{ a: 'A', b: 'B', severity: 'severe', mechanism: 'Demo mechanism' }, { a: 'C', b: 'D', severity: 'moderate', spacingHours: 2 }],
      allergyHits: [{ allergen: 'demo allergen' }], unresolved: [{ itemId: 'a' }],
    } }];
    const cards = medicineCards(records);
    expect(cards.map((card) => card.level)).toEqual(['soon', 'soon', 'space', 'soon', 'ask']);
    expect(cards[0].text).toContain('12 mg');
    expect(cards[2].text).toContain('2 hours');
    expect(cards[4].text).toContain('Demo line');
    for (const card of cards) {
      expect(card.why).toBeDefined();
      expect(typeof card.why.kind).toBe('string');
      expect(typeof card.why.detail).toBe('string');
      expect(typeof card.why.source).toBe('string');
    }
  });

  it('groups saved schedule rows and marks unverified data', () => {
    const records = [{ id: 'rx', items: [{ id: 'a', brandName: 'Demo item', resolvedDrugId: 'demo', dose: { perTakeCount: 1 } }],
      safety: { schedule: [{ itemId: 'a', slot: 'night', time: '21:00' }, { itemId: 'a', slot: 'morning', time: '08:00' }] } }];
    const groups = medicineSchedule(records, [{ drugId: 'demo', verified: false }]);
    expect(groups.morning[0]).toMatchObject({ name: 'Demo item', demo: true });
    expect(groups.night).toHaveLength(1);
    expect(groups.afternoon).toHaveLength(0);
  });
});
