import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  patientId: { type: String, required: true, index: true },
  appointmentId: String,
  question: String,
  diagnosis: String,
  note: { type: String, required: true },
  changes: { type: [mongoose.Schema.Types.Mixed], default: [] },
  overrideReason: String,
  caregiverAgreedAt: String,
  sharedConsentAt: { type: String, required: true },
  confirmedAt: { type: String, required: true },
  createdBy: { type: String, required: true },
}, { timestamps: true, versionKey: false });
import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';
export const VisitNote = usingMemoryDb ? createMemoryModel('VisitNote', { defaults: { changes: [] }, timestamps: true, uniqueIndexes: [['id']] }) : mongoose.models.VisitNote || mongoose.model('VisitNote', schema);
