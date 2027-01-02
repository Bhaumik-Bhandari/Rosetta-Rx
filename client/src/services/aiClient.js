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
  const controller = new globalThis.AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${baseUrl}${path}`, { ...options, signal: controller.signal });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error?.message || 'The demo reader is unavailable.');
    return body;
  } finally { clearTimeout(timeout); }
}

export async function readPrescription(image, patientId) {
  const form = new FormData();
  form.append('patientId', patientId);
  form.append('consent', 'true');
  form.append('image', image);
  const controller = new globalThis.AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const result = await apiRequest('/read-photo', { method: 'POST', body: form, signal: controller.signal });
    if (!Array.isArray(result?.lines)) throw new Error('Invalid reader response.');
    return { ...result, engine: typeof result.engine === 'string' ? result.engine : '',
      comparison: Array.isArray(result.comparison) ? result.comparison.filter((entry) =>
        typeof entry?.engine === 'string' && Number.isFinite(entry.score) && entry.score >= 0 && entry.score <= 1) : null,
      lines: result.lines.slice(0, 50)
      .filter((line) => typeof line?.text === 'string' && Number.isFinite(line.confidence))
      .map((line) => ({ text: line.text.slice(0, 500), confidence: Math.max(0, Math.min(1, line.confidence)) })) };
  } finally { clearTimeout(timeout); }
}

export function extractPrescription(image) {
  const form = new FormData();
  form.append('image', image);
  return send('/extract/prescription', { method: 'POST', body: form });
}

export function parsePrescription(text) {
  return send('/parse/prescription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
}
