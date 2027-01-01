/**
 * @file client/src/features/elderly/preferences.js - Stores per-patient simple-mode preferences.
 * @owner A
 * @author A (written with AI assistance)
 * @explain Simple mode is stored per patient profile ID so toggling it for one patient never carries over to other patients, family profiles, staff/doctor accounts, Doctor mode, or the login screen.
 * @dependsOn browser localStorage
 * @usedBy SettingsPage.jsx, QuestionSteps.jsx, Layout.jsx, LoginPage.jsx, PrivacyPanel.jsx, main.jsx
 * @contract none
 * @status real
 */
export const SIMPLE_MODE_EVENT = 'rosetta-simple-mode';
const LEGACY_KEY = 'simpleMode';
const KEY_PREFIX = 'simpleMode:patient:';

function storageKey(patientId) {
  return patientId ? `${KEY_PREFIX}${String(patientId)}` : '';
}

function notifySimpleMode(enabled) {
  if (typeof window !== 'undefined' && typeof window.Event === 'function') {
    window.dispatchEvent(new window.Event(SIMPLE_MODE_EVENT));
  }
  return enabled;
}

export function getSimpleMode(patientId) {
  const key = storageKey(patientId);
  if (!key) return false;
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

export function isSimpleModeActive() {
  if (typeof document === 'undefined') return false;
  return document.documentElement.dataset.simpleMode === 'true';
}

export function applySimpleMode(enabled) {
  const next = Boolean(enabled);
  if (typeof document !== 'undefined') {
    const previous = document.documentElement.dataset.simpleMode === 'true';
    document.documentElement.dataset.simpleMode = String(next);
    if (previous !== next) notifySimpleMode(next);
  }
  return next;
}

export function setSimpleMode(enabled, patientId) {
  const key = storageKey(patientId);
  if (!key) {
    applySimpleMode(false);
    return false;
  }
  const next = Boolean(enabled);
  try {
    window.localStorage.removeItem(LEGACY_KEY);
    if (next) window.localStorage.setItem(key, 'true');
    else window.localStorage.removeItem(key);
  } catch {
    /* Keep the current display setting in memory only. */
  }
  applySimpleMode(next);
  notifySimpleMode(next);
  return next;
}

export function clearSimpleModeForPatient(patientId) {
  const key = storageKey(patientId);
  if (!key) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* Ignore storage cleanup failures. */
  }
}

export function shouldEnableSimpleMode({ session, activePatientId, doctorLocked = false }) {
  if (doctorLocked) return false;
  if (!session || session.user?.role !== 'patient') return false;
  if (!activePatientId) return false;
  return getSimpleMode(activePatientId);
}

export function syncSimpleModeForContext(context) {
  return applySimpleMode(shouldEnableSimpleMode(context));
}
