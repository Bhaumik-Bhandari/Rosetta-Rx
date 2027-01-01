/** @file client/src/services/apiClient.js - Sends authenticated requests to the Express API. @owner A @author A (written with ChatGPT during the foundation task) @explain This wrapper adds the cached bearer token and turns API errors into readable exceptions. The base URL can be changed in the client environment file. @dependsOn auth/session.js @usedBy login and client repositories @contract docs/CONTRACTS.md @status real */
import { getSession } from '../auth/session.js';

const configuredUrl = (import.meta.env.VITE_API_URL || '').trim();
const isLocalLoopbackApi = /^https?:\/\/(localhost|127\.0\.0\.1):4000\/?$/i.test(configuredUrl);
const baseUrl = isLocalLoopbackApi ? '' : configuredUrl.replace(/\/$/, '');

export async function apiRequest(path, options = {}) {
  const session = await getSession();
  const headers = new Headers(options.headers);
  if (session?.token) headers.set('Authorization', `Bearer ${session.token}`);
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${baseUrl}/api${path}`, { ...options, headers });
  const text = response.status === 204 ? '' : await response.text();
  let body = null;
  if (text) {
    try { body = JSON.parse(text); } catch { body = null; }
  }
  if (!response.ok) {
    const error = new Error(body?.error?.message || 'The server could not complete the request.');
    error.status = response.status;
    throw error;
  }
  return body;
}
