/** @file server/src/models/FamilyAccess.js - Stores patient-granted caregiver access records. @owner A @author A (written with AI assistance) @explain Allows a patient to invite a caregiver account and withdraw access immediately on the server. @dependsOn mongoose, memoryModel @usedBy server/src/routes/family.js @contract Agent Guide F12 @status real */
import mongoose from 'mongoose';
import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

const familyAccessSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  patientId: { type: String, required: true },
  userId: { type: String, required: true },
  invitedEmail: { type: String, required: true },
  grantedAt: { type: String, required: true },
  expiresAt: { type: String, default: null },
  withdrawnAt: { type: String, default: null },
}, { versionKey: false });

export const FamilyAccess = usingMemoryDb
  ? createMemoryModel('FamilyAccess', { uniqueIndexes: [['id']] })
  : (mongoose.models.FamilyAccess || mongoose.model('FamilyAccess', familyAccessSchema));
