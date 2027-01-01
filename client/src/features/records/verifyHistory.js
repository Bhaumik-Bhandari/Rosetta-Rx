/**
 * @file client/src/features/records/verifyHistory.js - Requests server history verification.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Only synchronized patient histories have a server hash chain. Local family profiles remain on the device.
 * @dependsOn familyProfiles.js and apiClient.js
 * @usedBy HistoryVerification.jsx
 * @contract GET /audit/verify/:patientId
 * @status real
 */
import { isLocalFamilyProfile } from '../../db/repos/familyProfiles.js';
import { apiRequest } from '../../services/apiClient.js';

export async function verifyHistory(patientId) {
  if (!patientId || await isLocalFamilyProfile(patientId) || !navigator.onLine) {
    return { state: 'unavailable' };
  }
  try {
    const result = await apiRequest('/audit/verify/' + encodeURIComponent(patientId));
    if (typeof result.valid !== 'boolean' || !Number.isInteger(result.checked)) return { state: 'error' };
    return { state: result.valid ? 'valid' : 'broken', checked: result.checked };
  } catch {
    return { state: 'error' };
  }
}
