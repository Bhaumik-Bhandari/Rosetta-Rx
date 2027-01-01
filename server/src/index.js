/** @file server/src/index.js - Starts the server after connecting the database. @owner A @author A (written with ChatGPT during the foundation task) @explain This entry point connects storage before accepting requests and closes both the database and HTTP listener on shutdown. It keeps app construction separate so tests can import the Express app directly. @dependsOn server/src/app.js, server/src/db.js, server/src/config/index.js @usedBy npm run dev and npm start @contract none @status real @nextOwner B */
import { createApp } from './app.js';
import { connectDatabase, closeDatabase } from './db.js';
import { config } from './config/index.js';
import { Appointment } from './models/Appointment.js';
import { seedDemoData } from './seed/seed.js';

await connectDatabase();
// Booking must have its unique index before accepting requests.
await Appointment.createIndexes();
await seedDemoData();
const app = createApp();
const server = app.listen(config.port, '127.0.0.1', () => {
  console.log('Rosetta Rx server listening on configured port.');
});

async function shutdown() {
  server.close(async () => {
    await closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
