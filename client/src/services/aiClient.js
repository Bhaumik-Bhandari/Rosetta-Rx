/**
 * @file client/src/services/aiClient.js - Calls the local demo reading service.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain The browser sends a selected demo image directly to the mock reader. Failed requests are returned to the review screen so manual entry remains available.
 * @dependsOn FastAPI demo service
 * @usedBy capture and review screens
 * @contract docs/CONTRACTS.md#ai-service-api
 * @status STUB v0 - owner B will maintain the client integration
 * @nextOwner B
 */
const configuredUrl = (import.meta.env.VITE_AI_URL || '').trim();
const isLocalLoopbackAi = /^https?:\/\/(localhost|127\.0\.0\.1):8000\/?$/i.test(configuredUrl);
const baseUrl = isLocalLoopbackAi ? '' : configuredUrl.replace(/\/$/, '');

async function send(path, options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.message || 'The demo reader is unavailable.');
  return body;
}

export function readPrescription(image) {
  const form = new FormData();
  form.append('image', image);
  return send('/ocr/read', { method: 'POST', body: form });
}

export function extractPrescription(image) {
  const form = new FormData();
  form.append('image', image);
  return send('/extract/prescription', { method: 'POST', body: form });
}

export function parsePrescription(text) {
  return send('/parse/prescription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
}
