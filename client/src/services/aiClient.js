/**
 * @file client/src/services/aiClient.js - Calls the local demo reading service.
 * @explain The browser sends a selected demo image directly to the mock reader. Failed requests are returned to the review screen so manual entry remains available.
 * @dependsOn FastAPI demo service
 * @usedBy capture and review screens
 * @contract docs/CONTRACTS.md#ai-service-api
 */
import { apiRequest } from './apiClient.js';

const baseUrl = (import.meta.env.VITE_AI_URL || '').replace(/\/$/, '');

async function send(path, options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.message || 'The demo reader is unavailable.');
  return body;
}

export function readPrescription(image, patientId) {
  const form = new FormData();
  form.append('patientId', patientId);
  form.append('consent', 'true');
  form.append('image', image);
  return apiRequest('/read-photo', { method: 'POST', body: form });
}

export function extractPrescription(image) {
  const form = new FormData();
  form.append('image', image);
  return send('/extract/prescription', { method: 'POST', body: form });
}

export function parsePrescription(text) {
  return send('/parse/prescription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
}
