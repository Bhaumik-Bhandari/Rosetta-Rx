/** @file server/src/models/User.js - Stores demo user credentials and roles. @explain The model stores a bcrypt hash rather than a plaintext password. Email is unique so seeded demo accounts cannot duplicate on re-run. @dependsOn mongoose @usedBy auth route and seed script @contract docs/CONTRACTS.md @status real */
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  name: { type: String, required: true },
  role: { type: String, enum: ['patient', 'worker', 'doctor', 'supervisor'], required: true },
  passwordHash: { type: String, required: true },
  patientId: String,
  disabled: { type: Boolean, default: false },
}, { timestamps: true, versionKey: false });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const User = usingMemoryDb
  ? createMemoryModel('User', { defaults: { disabled: false }, timestamps: true, uniqueIndexes: [['id'], ['email']] })
  : (mongoose.models.User || mongoose.model('User', userSchema));
