import http from 'node:http';
import https from 'node:https';
import { URL } from 'node:url';

// Forward reading requests to the Python service without buffering uploads.
export function aiProxy(request, response) {
  const target = new URL(request.originalUrl, process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000');
  const transport = target.protocol === 'https:' ? https : http;
  const timeoutMs = Number(process.env.AI_PROXY_TIMEOUT_MS || 90000);
  const upstream = transport.request(target, {
    method: request.method,
    headers: { ...request.headers, host: target.host },
    timeout: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 90000,
  }, (result) => {
    response.writeHead(result.statusCode || 502, result.headers);
    result.pipe(response);
  });
  upstream.on('timeout', () => upstream.destroy(new Error('Reader timed out.')));
  upstream.on('error', () => {
    if (!response.headersSent) response.status(503).json({ error: { code: 'READER_UNAVAILABLE', message: 'The reading service is unavailable. Enter the lines manually.' } });
    else response.end();
  });
  request.on('aborted', () => upstream.destroy());
  request.pipe(upstream);
}
