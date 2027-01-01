/** @file server/src/index.js - Starts the server after connecting storage. @explain This entry point connects storage before accepting requests and closes both the database and HTTP listener on shutdown. It keeps app construction separate so tests can import the Express app directly. @dependsOn server/src/app.js, server/src/db.js, server/src/config/index.js @usedBy npm run dev and npm start @contract none @status real */
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase, closeDatabase, usingMemoryDb } from './db.js';
import { config } from './config/index.js';
import { seedDemoData } from './seed/seed.js';
import { Appointment } from './models/Appointment.js';

let server;

async function start() {
  await connectDatabase();
  if (!usingMemoryDb && mongoose.connection.readyState === 1) {
    // The unique doctor and slot index protects concurrent booking requests.
    await Appointment.createIndexes();
  }
  if (usingMemoryDb || (mongoose.connection.readyState === 1 && config.demoMode)) {
    await seedDemoData();
  }
  server = createApp().listen(config.port, process.env.HOST || '0.0.0.0', () => {
    console.log(`Rosetta Rx server listening on port ${config.port}`);
  });
  server.on('error', (error) => {
    console.error('[Rosetta Rx] Server error:', error);
    process.exit(1);
  });
}

async function shutdown() {
  const timer = setTimeout(() => process.exit(0), 2000);
  timer.unref?.();
  server?.closeAllConnections?.();
  if (server) await new Promise((resolve) => server.close(resolve));
  await closeDatabase();
  clearTimeout(timer);
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
start().catch(async (error) => {
  console.error('[Rosetta Rx] Startup failed:', error);
  await closeDatabase();
  process.exit(1);
});
