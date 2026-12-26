/**
 * @file client/src/features/elderly/preferences.js - Stores the simple-mode preference.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Simple mode changes presentation on this device. The document attribute lets shared styles respond immediately.
 * @dependsOn browser localStorage
 * @usedBy SettingsPage.jsx and main.jsx
 * @contract none
 * @status real
 */
export function getSimpleMode() {
  try { return window.localStorage.getItem('simpleMode') === 'true'; } catch { return false; }
}

export function applySimpleMode(enabled) {
  document.documentElement.dataset.simpleMode = String(enabled);
}

export function setSimpleMode(enabled) {
  try { window.localStorage.setItem('simpleMode', String(enabled)); } catch { /* Keep the current display setting. */ }
  applySimpleMode(enabled);
}
