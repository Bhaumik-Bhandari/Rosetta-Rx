/** @file server/src/models/Conflict.js - Stores field conflicts that need a human choice. @owner A @author A (written with ChatGPT during the foundation task) @explain The model keeps both competing values and the devices that produced them. A conflict remains open until a person resolves it. @dependsOn mongoose @usedBy sync service and conflict routes @contract shared/schemas/conflict.schema.json @status real @nextOwner B */
import mongoose from 'mongoose';

const conflictSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  entity: { type: String, required: true },
  recordId: { type: String, required: true },
  patientId: { type: String, required: true, index: true },
  field: { type: String, required: true },
  candidates: { type: [mongoose.Schema.Types.Mixed], required: true },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  resolvedValue: mongoose.Schema.Types.Mixed,
  resolvedBy: String,
  resolvedAt: String,
}, { versionKey: false });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const Conflict = usingMemoryDb
  ? createMemoryModel('Conflict', { defaults: { status: 'open', candidates: [] }, uniqueIndexes: [['id']] })
  : (mongoose.models.Conflict || mongoose.model('Conflict', conflictSchema));
