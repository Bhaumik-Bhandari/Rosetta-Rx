/**
 * @file client/src/features/doctor/doctorMode.js - Manages local share choices, consent, and demo PIN lock for Doctor mode.
 * @owner A
 * @author A (written with AI assistance)
 * @explain Persists the active Doctor mode lock in localStorage so reloads cannot bypass the PIN check. The PIN is hashed before storage and is a demo safeguard, not strong security.
 * @dependsOn localStorage, Web Crypto when available
 * @usedBy Guards.jsx, Layout.jsx, DoctorModePage.jsx
 * @contract Build Spec Section 9 (Hand-over Visit)
 * @status real
 */
const STORAGE_KEY = 'rosetta_doctor_mode_v1';
export const DOCTOR_MODE_EVENT = 'rosetta-doctor-mode';
export const DOCTOR_MODE_PATH = '/doctor-mode';

function notify() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new window.Event(DOCTOR_MODE_EVENT));
  }
}

export function isValidPin(pin) {
  return /^\d{4,6}$/.test(String(pin || '').trim());
}

export async function hashPin(pin) {
  const normalized = `rosetta-rx-demo:${String(pin || '').trim()}`;
  if (globalThis.crypto?.subtle && typeof globalThis.TextEncoder !== 'undefined') {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new globalThis.TextEncoder().encode(normalized));
    return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic digest for non-WebCrypto test environments only (demo safeguard).
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fallback-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function getDoctorModeState() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.active ? parsed : null;
  } catch {
    return null;
  }
}

export function isDoctorModeActive() {
  return Boolean(getDoctorModeState());
}

export function isDoctorAllowedPath(pathname) {
  return pathname === DOCTOR_MODE_PATH;
}

export function hasSelectedShare(shares) {
  return Boolean(shares && (shares.allergies || shares.medicines || shares.warnings || shares.unchecked));
}

export async function enterDoctorMode({ patientId, shares, question = '', pin, caregiverAgreed = false, consented = false }) {
  if (!patientId) throw new Error('Select a patient record first.');
  if (!consented) throw new Error('Confirm consent before starting Doctor mode.');
  if (!hasSelectedShare(shares)) throw new Error('Choose at least one section to share.');
  if (!isValidPin(pin)) throw new Error('Enter a 4 to 6 digit PIN.');
  const state = {
    active: true,
    patientId,
    shares: {
      allergies: Boolean(shares.allergies),
      medicines: Boolean(shares.medicines),
      warnings: Boolean(shares.warnings),
      unchecked: Boolean(shares.unchecked),
    },
    question: String(question || '').trim().slice(0, 500),
    caregiverAgreed: Boolean(caregiverAgreed),
    sharedConsentAt: new Date().toISOString(),
    pinHash: await hashPin(pin),
  };
  globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  notify();
  return state;
}

export async function exitDoctorMode(pin) {
  const current = getDoctorModeState();
  if (!current) return { ok: true };
  if (!isValidPin(pin)) return { ok: false, error: 'Enter the 4 to 6 digit PIN to leave Doctor mode.' };
  const candidateHash = await hashPin(pin);
  if (candidateHash !== current.pinHash) {
    return { ok: false, error: 'Incorrect PIN. Doctor mode remains locked.' };
  }
  globalThis.localStorage.removeItem(STORAGE_KEY);
  notify();
  return { ok: true };
}
