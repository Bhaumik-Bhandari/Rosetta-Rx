/**
 * @file client/src/features/elderly/__tests__/preferences.test.js - Verifies per-patient Simple Mode isolation.
 * @owner A
 * @author A (written with AI assistance)
 * @explain Ensures Simple Mode stays isolated to the selected patient profile and never carries over to other patients, staff/doctor accounts, Doctor mode, or the login screen.
 * @dependsOn preferences.js and Vitest
 * @usedBy client test command
 * @contract none
 * @status real
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearSimpleModeForPatient,
  getSimpleMode,
  isSimpleModeActive,
  setSimpleMode,
  shouldEnableSimpleMode,
  syncSimpleModeForContext,
} from '../preferences.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
    removeItem: (key) => { store.delete(key); },
    clear: () => { store.clear(); },
  };
}

describe('per-patient simple mode preferences', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;

  beforeEach(() => {
    const storage = createMemoryStorage();
    globalThis.window = {
      localStorage: storage,
      Event: class FakeEvent { constructor(type) { this.type = type; } },
      dispatchEvent: () => true,
    };
    globalThis.document = { documentElement: { dataset: { simpleMode: 'false' } } };
  });

  afterEach(() => {
    globalThis.window = originalWindow;
    globalThis.document = originalDocument;
  });

  it('saves simple mode strictly per patient ID and ignores legacy global keys', () => {
    globalThis.window.localStorage.setItem('simpleMode', 'true');
    expect(getSimpleMode('patient-a')).toBe(false);
    expect(getSimpleMode('patient-b')).toBe(false);

    setSimpleMode(true, 'patient-a');
    expect(globalThis.window.localStorage.getItem('simpleMode')).toBeNull();
    expect(getSimpleMode('patient-a')).toBe(true);
    expect(getSimpleMode('patient-b')).toBe(false);
  });

  it('never enables simple mode for login, doctors, workers, supervisors, or Doctor mode', () => {
    setSimpleMode(true, 'patient-a');

    expect(shouldEnableSimpleMode({ session: null, activePatientId: 'patient-a', doctorLocked: false })).toBe(false);
    expect(shouldEnableSimpleMode({ session: { user: { role: 'doctor' } }, activePatientId: 'patient-a', doctorLocked: false })).toBe(false);
    expect(shouldEnableSimpleMode({ session: { user: { role: 'worker' } }, activePatientId: 'patient-a', doctorLocked: false })).toBe(false);
    expect(shouldEnableSimpleMode({ session: { user: { role: 'supervisor' } }, activePatientId: 'patient-a', doctorLocked: false })).toBe(false);
    expect(shouldEnableSimpleMode({ session: { user: { role: 'patient' } }, activePatientId: 'patient-a', doctorLocked: true })).toBe(false);
    expect(shouldEnableSimpleMode({ session: { user: { role: 'patient' } }, activePatientId: 'patient-b', doctorLocked: false })).toBe(false);

    expect(syncSimpleModeForContext({ session: { user: { role: 'patient' } }, activePatientId: 'patient-a', doctorLocked: true })).toBe(false);
    expect(isSimpleModeActive()).toBe(false);

    expect(syncSimpleModeForContext({ session: { user: { role: 'patient' } }, activePatientId: 'patient-a', doctorLocked: false })).toBe(true);
    expect(isSimpleModeActive()).toBe(true);
  });

  it('clears only the requested patient preference', () => {
    setSimpleMode(true, 'patient-a');
    setSimpleMode(true, 'patient-b');
    clearSimpleModeForPatient('patient-a');
    expect(getSimpleMode('patient-a')).toBe(false);
    expect(getSimpleMode('patient-b')).toBe(true);
  });
});
