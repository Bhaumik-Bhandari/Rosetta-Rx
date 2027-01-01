/** @file server/src/models/ConsentRecord.js - Stores patient consent choices by purpose. @owner A @author A (written with AI assistance) @explain Tracks explicit patient consent grants and withdrawals for storage, reading assistance, doctor sharing, caregiver access, and reminders. @dependsOn mongoose, memoryModel @usedBy server/src/routes/privacy.js @contract Agent Guide F15 @status real */
import mongoose from 'mongoose';
import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const CONSENT_PURPOSES = [
  'data_storage',
  'ai_reading',
  'doctor_sharing',
  'caregiver_access',
  'reminders',
];

const consentRecordSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  patientId: { type: String, default: null, index: true },
  purpose: { type: String, enum: CONSENT_PURPOSES, required: true },
  granted: { type: Boolean, required: true },
  updatedAt: { type: String, required: true },
  withdrawnAt: { type: String, default: null },
}, { versionKey: false });

export const ConsentRecord = usingMemoryDb
  ? createMemoryModel('ConsentRecord', { uniqueIndexes: [['id'], ['userId', 'purpose']] })
  : (mongoose.models.ConsentRecord || mongoose.model('ConsentRecord', consentRecordSchema));
