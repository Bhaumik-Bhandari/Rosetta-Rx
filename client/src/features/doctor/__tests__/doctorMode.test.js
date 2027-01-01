/**
 * @file client/src/features/doctor/__tests__/doctorMode.test.js - Verifies Doctor mode consent, share selection, and PIN lock enforcement.
 * @owner A
 * @author A (written with AI assistance)
 * @explain Tests the "Done when" criterion for Person A's Doctor mode task: other app screens cannot be opened without the PIN.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DOCTOR_MODE_PATH,
  enterDoctorMode,
  exitDoctorMode,
  getDoctorModeState,
  isDoctorAllowedPath,
  isDoctorModeActive,
  isValidPin,
} from '../doctorMode.js';

function createStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    clear: () => { map.clear(); },
  };
}

describe('Doctor mode and PIN lock', () => {
  beforeEach(() => {
    globalThis.localStorage = createStorage();
  });

  it('requires valid 4 to 6 digit PINs, consent, and at least one shared section', async () => {
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12ab')).toBe(false);
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123456')).toBe(true);

    await expect(enterDoctorMode({
      patientId: 'p-1',
      shares: { allergies: true, medicines: false, warnings: false, unchecked: false },
      pin: '1234',
      consented: false,
    })).rejects.toThrow(/consent/i);

    await expect(enterDoctorMode({
      patientId: 'p-1',
      shares: { allergies: false, medicines: false, warnings: false, unchecked: false },
      pin: '1234',
      consented: true,
    })).rejects.toThrow(/section/i);
  });

  it('blocks other app screens until the matching PIN is entered', async () => {
    await enterDoctorMode({
      patientId: 'p-1',
      shares: { allergies: true, medicines: true, warnings: false, unchecked: true },
      question: 'Take with food?',
      pin: '2580',
      consented: true,
      caregiverAgreed: true,
    });

    expect(isDoctorModeActive()).toBe(true);
    expect(getDoctorModeState().caregiverAgreed).toBe(true);
    expect(JSON.stringify(getDoctorModeState())).not.toContain('2580');

    expect(isDoctorAllowedPath(DOCTOR_MODE_PATH)).toBe(true);
    for (const blocked of ['/today', '/medicines', '/records', '/settings', '/family', '/scan', '/card', '/dose-history']) {
      expect(isDoctorAllowedPath(blocked)).toBe(false);
    }

    const wrong = await exitDoctorMode('1111');
    expect(wrong.ok).toBe(false);
    expect(isDoctorModeActive()).toBe(true);

    const right = await exitDoctorMode('2580');
    expect(right.ok).toBe(true);
    expect(isDoctorModeActive()).toBe(false);
  });
});
