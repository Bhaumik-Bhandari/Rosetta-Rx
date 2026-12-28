/**
 * @file client/src/features/records/__tests__/verifyHistory.test.js - Checks patient audit history verification helper.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The tests cover valid, invalid, offline and error outcomes when verifying patient history.
 * @dependsOn Vitest and verifyHistory.js
 * @usedBy client test command
 * @contract docs/CONTRACTS.md
 * @status real
 */
import { describe, expect, it, vi } from 'vitest';
import { verifyHistory } from '../verifyHistory.js';

describe('verifyHistory', () => {
  it('returns valid status with checked count when the audit chain is intact', async () => {
    const request = vi.fn().mockResolvedValue({ valid: true, checked: 5 });
    const result = await verifyHistory('patient-1', { request, online: true });
    expect(request).toHaveBeenCalledWith('/audit/verify/patient-1');
    expect(result).toEqual({ status: 'valid', checked: 5 });
  });

  it('returns invalid status with brokenAt id when the audit chain is broken', async () => {
    const request = vi.fn().mockResolvedValue({ valid: false, checked: 3, brokenAt: 'evt-42' });
    const result = await verifyHistory('patient 1', { request, online: true });
    expect(request).toHaveBeenCalledWith('/audit/verify/patient%201');
    expect(result).toEqual({ status: 'invalid', checked: 3, brokenAt: 'evt-42' });
  });

  it('returns offline status without calling the API when offline', async () => {
    const request = vi.fn();
    const result = await verifyHistory('patient-1', { request, online: false });
    expect(request).not.toHaveBeenCalled();
    expect(result).toEqual({ status: 'offline' });
  });

  it('returns error status when the request fails or returns an invalid payload', async () => {
    const failingRequest = vi.fn().mockRejectedValue(new Error('Server error'));
    await expect(verifyHistory('patient-1', { request: failingRequest, online: true })).resolves.toEqual({ status: 'error' });

    const badPayloadRequest = vi.fn().mockResolvedValue({});
    await expect(verifyHistory('patient-1', { request: badPayloadRequest, online: true })).resolves.toEqual({ status: 'error' });

    await expect(verifyHistory('', { request: failingRequest, online: true })).resolves.toEqual({ status: 'error' });
  });
});
