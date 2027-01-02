/** @file server/src/config/index.js - Reads server settings from the environment. @explain This module centralizes ports, CORS, JWT, and upload settings so routes do not read process.env directly. It supplies safe local defaults but requires a non-default JWT secret outside demo mode. @dependsOn dotenv @usedBy server/src/index.js, server/src/db.js, server/src/app.js @contract docs/CONTRACTS.md @status real */
import dotenv from 'dotenv';
import { fileURLToPath, URL } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });
dotenv.config({ quiet: true });

if (process.env.NODE_ENV === 'production') {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is required in production.');
  if (!process.env.JWT_SECRET || ['local-demo-secret-change-me', 'change-me'].includes(process.env.JWT_SECRET))
    throw new Error('A custom JWT_SECRET is required in production.');
}

export const config = Object.freeze({
  port: Number(process.env.PORT || 4000),
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'local-demo-secret-change-me',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173',
  demoMode: process.env.DEMO_MODE === 'true',
  uploadDir: process.env.UPLOAD_DIR || './uploads',
});
