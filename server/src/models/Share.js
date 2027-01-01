/**
 * @file server/src/models/Share.js - Stores patient-authorized access grants.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Existing doctor grants retain their original fields. Caregiver grants add a recipient, consent time and expiry.
 * @dependsOn mongoose
 * @usedBy share routes and role scoping
 * @contract docs/CONTRACTS.md
 * @status real
 * @nextOwner B
 */
import mongoose from 'mongoose';

const shareSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  patientId: { type: String, required: true, index: true },
  doctorId: { type: String, required: true },
  kind: { type: String, enum: ['doctor', 'caregiver'] },
  caregiverId: String,
  consentedAt: String,
  expiresAt: String,
  createdBy: { type: String, required: true },
  createdAt: { type: String, required: true },
}, { versionKey: false });
shareSchema.index({ patientId: 1, doctorId: 1 }, { unique: true });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const Share = usingMemoryDb
  ? createMemoryModel('Share', { uniqueIndexes: [['id'], ['patientId', 'doctorId']] })
  : (mongoose.models.Share || mongoose.model('Share', shareSchema));
