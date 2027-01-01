/** @file server/src/models/Change.js - Stores idempotent sync changes and their patient hash-chain metadata. @owner A @author A (written with ChatGPT during the foundation task) @explain The unique change id makes repeated pushes safe. `patientId` and `cursor` support per-patient history verification and ordered pull requests. @dependsOn mongoose @usedBy sync service, audit route @contract shared/schemas/change.schema.json @status real @nextOwner B */
import mongoose from 'mongoose';

const changeSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  patientId: { type: String, required: true, index: true },
  entity: { type: String, required: true },
  recordId: { type: String, required: true },
  field: { type: String, required: true },
  value: mongoose.Schema.Types.Mixed,
  op: { type: String, required: true },
  deviceId: { type: String, required: true },
  userId: { type: String, required: true },
  lamport: { type: Number, required: true },
  baseVersion: { type: Number, required: true },
  ts: { type: String, required: true },
  priority: { type: String, enum: ['urgent', 'normal', 'bulk'], required: true },
  prevHash: { type: String, required: true },
  hash: { type: String, required: true },
  cursor: { type: Number, required: true },
}, { versionKey: false });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const Change = usingMemoryDb
  ? createMemoryModel('Change', { uniqueIndexes: [['id']] })
  : (mongoose.models.Change || mongoose.model('Change', changeSchema));
