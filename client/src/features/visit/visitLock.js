import { db } from '../../db/db.js';

const marker = 'rosetta-visit-locked';
export function isVisitLocked() {
  return typeof window !== 'undefined' && window.localStorage.getItem(marker) === '1';
}
const encode = (bytes) => Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
const decode = (hex) => Uint8Array.from(hex.match(/.{2}/g) || [], (byte) => parseInt(byte, 16));
async function derivePin(pin, salt) {
  const key = await crypto.subtle.importKey('raw', new window.TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return encode(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: decode(salt), iterations: 100000,
    hash: 'SHA-256' }, key, 256));
}
export async function lockVisit(pin, context) {
  if (!/^\d{4,8}$/.test(pin) || !context.consentAt || !context.patientId) throw new Error('Enter a 4–8 digit PIN and record consent.');
  const salt = encode(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await derivePin(pin, salt);
  await db.meta.put({ key: 'visitLock', value: { ...context, salt, hash } });
  window.localStorage.setItem(marker, '1');
  window.dispatchEvent(new window.Event('rosetta-visit-lock'));
}
export async function getVisitLock() { return (await db.meta.get('visitLock'))?.value; }
export async function unlockVisit(pin) {
  const lock = await getVisitLock();
  if (!lock || !/^\d{4,8}$/.test(pin) || await derivePin(pin, lock.salt) !== lock.hash) return false;
  await db.meta.delete('visitLock');
  window.localStorage.removeItem(marker);
  window.dispatchEvent(new window.Event('rosetta-visit-lock'));
  return true;
}
