/** @file server/src/models/Slot.js - Stores generated demo doctor availability. @owner A @author A (written with ChatGPT during the foundation task) @explain Slots are synthetic 30-minute openings tied to seeded doctors. The appointment unique index remains the final double-booking guard. @dependsOn mongoose @usedBy doctor availability route and seed script @contract appointment and doctor API in docs/CONTRACTS.md @status real @nextOwner B */
import mongoose from 'mongoose';

const slotSchema = new mongoose.Schema({
  doctorId: { type: String, required: true, index: true },
  start: { type: String, required: true },
  end: { type: String, required: true },
  mode: { type: String, enum: ['video', 'inperson'], default: 'inperson' },
}, { versionKey: false });
slotSchema.index({ doctorId: 1, start: 1 }, { unique: true });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const Slot = usingMemoryDb
  ? createMemoryModel('Slot', { defaults: { mode: 'inperson' }, uniqueIndexes: [['doctorId', 'start']] })
  : (mongoose.models.Slot || mongoose.model('Slot', slotSchema));
