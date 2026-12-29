/** @file server/src/app.js - Builds the Express API, static client hosting, and common middleware. @owner A @author A (written with ChatGPT during the foundation task) @explain This function creates a testable Express app without opening a port. It applies CORS and JSON limits, mounts API and demo reader routes, serves the built React client when present, and attaches the shared error handler. @dependsOn Express, cors, server route modules @usedBy server/src/index.js and Supertest @contract docs/CONTRACTS.md @status real @nextOwner B */
import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config/index.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { patientsRouter } from './routes/patients.js';
import { prescriptionsRouter } from './routes/prescriptions.js';
import { syncRouter } from './routes/sync.js';
import { conflictsRouter } from './routes/conflicts.js';
import { auditRouter } from './routes/audit.js';
import { demoRouter } from './routes/demo.js';
import { appointmentsRouter } from './routes/appointments.js';
import { notificationsRouter } from './routes/notifications.js';
import { supervisorRouter } from './routes/supervisor.js';
import { uploadsRouter } from './routes/uploads.js';
import { sharesRouter } from './routes/shares.js';
import { caregiverSharesRouter } from './routes/caregiverShares.js';
import { familyRouter } from './routes/family.js';
import { aiRouter } from './routes/ai.js';
import { aiProxy } from './routes/aiProxy.js';
import { privacyRouter } from './routes/privacy.js';
import { errorHandler } from './middleware/error.js';

const clientDist = resolve(dirname(fileURLToPath(import.meta.url)), '../../client/dist');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.corsOrigin }));
  if (process.env.MOCK_AI !== 'true') {
    app.use(['/ocr', '/parse', '/match', '/patients/duplicate-score'], aiProxy);
  }
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', healthRouter);
  app.use('/api', authRouter);
  app.use('/api', patientsRouter);
  app.use('/api', prescriptionsRouter);
  app.use('/api', syncRouter);
  app.use('/api', conflictsRouter);
  app.use('/api', auditRouter);
  app.use('/api', demoRouter);
  app.use('/api', appointmentsRouter);
  app.use('/api', notificationsRouter);
  app.use('/api', supervisorRouter);
  app.use('/api', uploadsRouter);
  app.use('/api', sharesRouter);
  app.use('/api', caregiverSharesRouter);
  app.use('/api', familyRouter);
  app.use('/api', privacyRouter);
  if (process.env.MOCK_AI === 'true') app.use(aiRouter);
  app.use('/api', (_request, response) => response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } }));
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_request, response) => response.sendFile(resolve(clientDist, 'index.html')));
  } else {
    app.use((_request, response) => response.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found.' } }));
  }
  app.use(errorHandler);
  return app;
}
