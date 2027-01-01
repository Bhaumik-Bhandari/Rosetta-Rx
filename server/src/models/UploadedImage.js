import mongoose from 'mongoose';
const schema = new mongoose.Schema({ filename: { type: String, unique: true, required: true },
  patientId: { type: String, index: true, required: true }, consentAt: { type: Date, required: true }
}, { timestamps: true, versionKey: false });
import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';
export const UploadedImage = usingMemoryDb ? createMemoryModel('UploadedImage', { timestamps: true, uniqueIndexes: [['filename']] }) : mongoose.models.UploadedImage || mongoose.model('UploadedImage', schema);
