/**
 * @file client/src/features/records/__tests__/verifyHistory.test.js - Checks history verification states.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Verification reports server results and handles unavailable histories without sending local profile IDs.
 * @dependsOn verifyHistory.js and Vitest
 * @usedBy npm test
 * @contract audit verification response
 * @status real
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { verifyHistory } from '../verifyHistory.js';
import { isLocalFamilyProfile } from '../../../db/repos/familyProfiles.js';
import { apiRequest } from '../../../services/apiClient.js';

vi.mock('../../../db/repos/familyProfiles.js', () => ({ isLocalFamilyProfile: vi.fn() }));
vi.mock('../../../services/apiClient.js', () => ({ apiRequest: vi.fn() }));

afterEach(() => { vi.resetAllMocks(); vi.unstubAllGlobals(); });

describe('history verification', () => {
  it('reports valid and broken server chains', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    apiRequest.mockResolvedValueOnce({ valid: true, checked: 3 }).mockResolvedValueOnce({ valid: false, checked: 1 });
    expect(await verifyHistory('patient')).toEqual({ state: 'valid', checked: 3 });
    expect(await verifyHistory('patient')).toEqual({ state: 'broken', checked: 1 });
    expect(apiRequest).toHaveBeenCalledWith('/audit/verify/patient');
  });

  it('keeps local profiles and offline requests off the network', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    isLocalFamilyProfile.mockResolvedValueOnce(true);
    expect(await verifyHistory('local')).toEqual({ state: 'unavailable' });
    vi.stubGlobal('navigator', { onLine: false });
    expect(await verifyHistory('patient')).toEqual({ state: 'unavailable' });
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('handles failed or malformed responses', async () => {
    vi.stubGlobal('navigator', { onLine: true });
    apiRequest.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({});
    expect(await verifyHistory('patient')).toEqual({ state: 'error' });
    expect(await verifyHistory('patient')).toEqual({ state: 'error' });
  });
});
