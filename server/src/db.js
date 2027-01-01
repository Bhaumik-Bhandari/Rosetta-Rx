/** @file server/src/db.js - Connects Mongoose when MONGO_URI is set, otherwise uses an in-memory store. @owner A @author A (written with ChatGPT during the foundation task) @explain Local and preview runs use the in-memory store when MONGO_URI is empty so the server boots immediately without downloading a database binary. A provided URI uses Mongoose directly. @dependsOn mongoose @usedBy server/src/index.js @contract none @status real @nextOwner B */
import mongoose from 'mongoose';
import { config } from './config/index.js';

export const usingMemoryDb = !config.mongoUri;

export async function connectDatabase() {
  if (!config.mongoUri) {
    console.warn('[Rosetta Rx] MONGO_URI not set — using in-memory demo database.');
    return;
  }
  mongoose.set('bufferCommands', false);
  try {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
    });
  } catch (error) {
    console.warn('[Rosetta Rx] Could not connect to MongoDB:', error?.message || error);
  }
}

export async function closeDatabase() {
  if (config.mongoUri && mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
    } catch {
      /* ignore disconnect errors during shutdown */
    }
  }
}
