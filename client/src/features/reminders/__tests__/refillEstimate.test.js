import { describe, expect, it } from 'vitest';
import { estimateRefill } from '../refillEstimate.js';

const item = { status: 'active', readStatus: 'confirmed',
  dose: { perTakeCount: 2, timesPerDay: 2, asNeeded: false } };
const date = '2026-01-01T12:00:00Z';

describe('refill estimate', () => {
  it('uses the entered quantity and confirmed daily schedule', () => {
    expect(estimateRefill(item, 19, date).days).toBe(4);
    expect(estimateRefill(item, 0, date).days).toBe(0);
  });
  it('omits estimates for as-needed, stopped, unconfirmed or invalid data', () => {
    for (const value of [{ ...item, status: 'stopped' }, { ...item, status: 'unsure' },
      { ...item, readStatus: 'pending' }, { ...item, dose: { ...item.dose, asNeeded: true } },
      { ...item, dose: {} }]) expect(estimateRefill(value, 10, date)).toBeNull();
    for (const quantity of ['', null, -1, Infinity, 'bad']) expect(estimateRefill(item, quantity, date)).toBeNull();
    expect(estimateRefill(item, 10, 'invalid')).toBeNull();
  });
});
