import { MongoMemoryServer } from 'mongodb-memory-server';

// Uses an isolated temporary database. The first run may download a MongoDB binary.
let mongo;
let closeDatabase;
try {
  mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  process.env.MONGO_URI = mongo.getUri();
  const db = await import('../server/src/db.js');
  closeDatabase = db.closeDatabase;
  const { Patient } = await import('../server/src/models/Patient.js');
  if (db.usingMemoryDb) throw new Error('MongoDB storage was not selected.');
  await db.connectDatabase();
  await Patient.create({ id: 'persistence-check', name: 'Demo', dob: '1980-01-01',
    village: 'Example', createdBy: 'demo' });
  await db.closeDatabase();
  await db.connectDatabase();
  if (!(await Patient.findOne({ id: 'persistence-check' }).lean())) throw new Error('Record missing after reconnect.');
  console.log('PASS MongoDB record persisted across disconnect/reconnect');
} finally {
  if (closeDatabase) await closeDatabase();
  if (mongo) await mongo.stop();
}
