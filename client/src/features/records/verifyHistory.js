/**
 * @file client/src/features/records/verifyHistory.js - Verifies patient audit history against the server.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Calls the audit verification endpoint for a patient and normalizes valid, invalid, offline and error states for RecordsPage.
 * @dependsOn services/apiClient.js
 * @usedBy RecordsPage.jsx
 * @contract docs/CONTRACTS.md
 * @status real
 */
import { apiRequest } from '../../services/apiClient.js';

function isDeviceOnline(online) {
  if (typeof online === 'boolean') return online;
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export async function verifyHistory(patientId, { request = apiRequest, online } = {}) {
  if (!patientId) return { status: 'error' };
  if (!isDeviceOnline(online)) return { status: 'offline' };
  try {
    const result = await request('/audit/verify/' + encodeURIComponent(patientId));
    if (typeof result?.valid !== 'boolean') return { status: 'error' };
    if (result.valid) return { status: 'valid', checked: result.checked ?? 0 };
    return { status: 'invalid', checked: result.checked ?? 0, brokenAt: result.brokenAt || '' };
  } catch {
    if (!isDeviceOnline(online)) return { status: 'offline' };
    return { status: 'error' };
  }
}
