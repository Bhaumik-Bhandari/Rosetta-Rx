/** @file server/src/app.js - Builds the Express API, static client hosting, and common middleware. @explain This function creates a testable Express app without opening a port. It applies CORS and JSON limits, mounts API and demo reader routes, serves the built React client when present, and attaches the shared error handler. @dependsOn Express, cors, server route modules @usedBy server/src/index.js and Supertest @contract docs/CONTRACTS.md @status real */
import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { config } from './config/index.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { patientsRouter } from './routes/patients.js';
import { prescriptionsRouter } from './routes/prescriptions.js';
import { syncRouter } from './routes/sync.js';
import { conflictsRouter } from './routes/conflicts.js';
import { auditRouter } from './routes/audit.js';
import { demoRouter } from './routes/demo.js';
import { visitsRouter } from './routes/visits.js';
import { appointmentsRouter } from './routes/appointments.js';
import { notificationsRouter } from './routes/notifications.js';
import { supervisorRouter } from './routes/supervisor.js';
import { photoRouter } from './routes/readPhoto.js';
import { uploadsRouter } from './routes/uploads.js';
import { sharesRouter } from './routes/shares.js';
import { caregiverSharesRouter } from './routes/caregiverShares.js';
import { familyRouter } from './routes/family.js';
import { aiRouter } from './routes/ai.js';
import { aiProxy } from './routes/aiProxy.js';
import { privacyRouter } from './routes/privacy.js';
import { errorHandler } from './middleware/error.js';
import { createRateLimiter } from './middleware/rateLimit.js';

const clientDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../client/dist');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((request, response, next) => {
    response.set('X-Content-Type-Options', 'nosniff');
    response.set('Referrer-Policy', 'no-referrer');
    response.set('Permissions-Policy', 'camera=(self), geolocation=(), microphone=()');
    const isHttps = request.secure || String(request.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
    if (isHttps) {
      response.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });
  const apiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 300, keyPrefix: 'api' });
  const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20, keyPrefix: 'auth', message: 'Too many sign-in attempts. Wait before trying again.' });
  const uploadLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30, keyPrefix: 'upload', message: 'Too many uploads or scan requests. Wait before trying again.' });
  const configuredOrigins = typeof config.corsOrigin === 'string'
    ? config.corsOrigin.split(',').map((item) => item.trim()).filter(Boolean)
    : [];
  const defaultOrigins = new Set(['http://localhost:5173', 'http://127.0.0.1:5173', ...configuredOrigins]);
  app.use(cors((request, callback) => {
    const origin = request.headers.origin;
    if (!origin) return callback(null, { origin: true });
    if (config.corsOrigin === true || defaultOrigins.has(origin)) {
      return callback(null, { origin: true });
    }
    try {
      const originHost = new URL(origin).host;
      const forwardedHost = String(request.headers['x-forwarded-host'] || request.headers.host || '').split(',')[0].trim();
      if (forwardedHost && originHost === forwardedHost) {
        return callback(null, { origin: true });
      }
    } catch {
    }
    return callback(null, { origin: false });
  }));
  if (process.env.MOCK_AI !== 'true') {
    app.use(['/ocr', '/extract', '/parse', '/match', '/patients/duplicate-score'], uploadLimiter, aiProxy);
  }
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', apiLimiter);
  app.use('/api/auth/login', authLimiter);
  app.use('/api/uploads', uploadLimiter);
  app.use('/api', healthRouter);
  app.use('/api', authRouter);
  app.use('/api', patientsRouter);
  app.use('/api', prescriptionsRouter);
  app.use('/api', syncRouter);
  app.use('/api', conflictsRouter);
  app.use('/api', auditRouter);
  app.use('/api', demoRouter);
  app.use('/api', visitsRouter);
  app.use('/api', appointmentsRouter);
  app.use('/api', notificationsRouter);
  app.use('/api', supervisorRouter);
  app.use('/api', uploadsRouter);
  app.use('/api', photoRouter);
  app.use('/api', sharesRouter);
  app.use('/api', caregiverSharesRouter);
  app.use('/api', familyRouter);
  app.use('/api', privacyRouter);
  if (process.env.MOCK_AI === 'true') app.use(uploadLimiter, aiRouter);
  app.use('/api', (_request, response) => response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } }));
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (request, response, next) => {
      if (request.path.startsWith('/api')) return next();
      response.sendFile(resolve(clientDist, 'index.html'));
    });
  } else {
    app.use((_request, response) => response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } }));
  }
  app.use((error, _request, response, next) => {
    if (error?.name === 'MongooseError' || error?.name === 'MongoNetworkError' || /not connected|buffering timed out/i.test(error?.message || '')) {
      return response.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database is currently connecting or unavailable. Please try again shortly.' } });
    }
    return next(error);
  });
  app.use(errorHandler);
  return app;
}
