import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  id: { type: String, unique: true, required: true },
  createdBy: { type: String, required: true },
  deletedBy: String,
  deletedAt: { type: Date, default: Date.now }
}, { versionKey: false });
import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';
export const DeletedPatient = usingMemoryDb ? createMemoryModel('DeletedPatient', { uniqueIndexes: [['id']] }) : mongoose.models.DeletedPatient || mongoose.model('DeletedPatient', schema);
