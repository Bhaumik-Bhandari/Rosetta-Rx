/** @file server/src/index.js - Starts the server after connecting the database. @owner A @author A (written with ChatGPT during the foundation task) @explain This entry point connects storage before accepting requests and closes both the database and HTTP listener on shutdown. It keeps app construction separate so tests can import the Express app directly. @dependsOn server/src/app.js, server/src/db.js, server/src/config/index.js @usedBy npm run dev and npm start @contract none @status real @nextOwner B */
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase, closeDatabase, usingMemoryDb } from './db.js';
import { config } from './config/index.js';
import { seedDemoData } from './seed/seed.js';

const app = createApp();
const server = app.listen(config.port, process.env.HOST || '0.0.0.0', () => {
  console.log(`Rosetta Rx server listening on http://0.0.0.0:${config.port}`);
});

server.on('error', (error) => {
  console.error('[Rosetta Rx] Server error:', error);
  process.exit(1);
});

(async () => {
  try {
    await connectDatabase();
    if (usingMemoryDb || (mongoose.connection.readyState === 1 && config.demoMode)) {
      await seedDemoData();
    }
  } catch (error) {
    console.warn('[Rosetta Rx] Database initialization warning:', error?.message || error);
  }
})();

async function shutdown() {
  const timer = setTimeout(() => process.exit(0), 2000);
  timer.unref?.();
  server.closeAllConnections?.();
  server.close(async () => {
    await closeDatabase();
    clearTimeout(timer);
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
