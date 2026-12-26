/** @file server/src/db.js - Connects Mongoose to configured or in-memory MongoDB. @owner A @author A (written with ChatGPT during the foundation task) @explain Local development and tests get an in-memory MongoDB when MONGO_URI is empty, so no database service is required. A provided URI is used for persistent deployments. @dependsOn mongoose, mongodb-memory-server @usedBy server/src/index.js @contract none @status real @nextOwner B */
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config/index.js';

process.env.MONGOMS_DOWNLOAD_DIR ||= resolve(dirname(fileURLToPath(import.meta.url)), '../.cache/mongodb-binaries');

let memoryServer;

export async function connectDatabase() {
  if (config.mongoUri) {
    await mongoose.connect(config.mongoUri);
    return;
  }
  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri());
}

export async function closeDatabase() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
  memoryServer = undefined;
}
