/** @file server/src/models/Prescription.js - Stores prescription records and history versions. @owner A @author A (written with ChatGPT during the foundation task) @explain Prescriptions keep their device-generated UUID and validated fields. The document stores item and safety data so a thin prototype can retrieve a case without extra joins. @dependsOn mongoose @usedBy prescription routes @contract shared/schemas/prescription.schema.json @status real @nextOwner B */
import mongoose from 'mongoose';

const prescriptionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  patientId: { type: String, required: true, index: true },
  source: { type: String, enum: ['photo', 'manual', 'doctor'], required: true },
  imageRef: String,
  prescribedBy: String,
  prescribedOn: String,
  items: { type: [mongoose.Schema.Types.Mixed], default: [] },
  safety: mongoose.Schema.Types.Mixed,
  status: { type: String, enum: ['draft', 'confirmed'], default: 'draft' },
  createdBy: { type: String, required: true },
  version: { type: Number, default: 1 },
}, { timestamps: true, versionKey: false });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const Prescription = usingMemoryDb
  ? createMemoryModel('Prescription', {
      defaults: { items: [], status: 'draft', version: 1 },
      timestamps: true,
      uniqueIndexes: [['id']],
    })
  : (mongoose.models.Prescription || mongoose.model('Prescription', prescriptionSchema));
