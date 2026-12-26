/**
 * @file client/src/features/safety/__tests__/refreshMedicineData.test.js - Checks cached report fallback.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain These tests keep local reports available when a refresh fails.
 * @dependsOn refreshMedicineData.js and Vitest
 * @usedBy client tests
 * @contract none
 * @status real
 */
import { describe, expect, it, vi } from 'vitest';
import { refreshMedicineData } from '../refreshMedicineData.js';

describe('medicine view refresh', () => {
  it('reads the local report before and after a successful refresh', async () => {
    const events = [];
    expect(await refreshMedicineData(async () => events.push('cache'), async () => events.push('remote'))).toBe(true);
    expect(events).toEqual(['cache', 'remote', 'cache']);
  });

  it('keeps the local report when the remote refresh fails', async () => {
    const readCache = vi.fn();
    expect(await refreshMedicineData(readCache, async () => { throw new Error('Unavailable'); })).toBe(false);
    expect(readCache).toHaveBeenCalledTimes(1);
  });

  it('reports a failed timeline refresh and supports offline reads', async () => {
    const readCache = vi.fn();
    expect(await refreshMedicineData(readCache, async () => false)).toBe(false);
    expect(await refreshMedicineData(readCache, null)).toBe(true);
  });
});
