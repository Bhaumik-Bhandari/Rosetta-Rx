/** @file server/src/models/Patient.js - Stores patient records and per-field sync versions. @owner A @author A (written with ChatGPT during the foundation task) @explain Device-created UUID strings remain stable across offline sync. Field versions help detect concurrent edits to the same patient field. @dependsOn mongoose @usedBy patient routes and sync service @contract shared/schemas/patient.schema.json @status real @nextOwner B */
import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  dob: { type: String, required: true },
  village: { type: String, required: true },
  phone: String,
  caregiverName: String,
  allergies: { type: [String], default: [] },
  conditions: { type: [String], default: [] },
  createdBy: { type: String, required: true },
  version: { type: Number, default: 1 },
  fieldVersions: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true, versionKey: false });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const Patient = usingMemoryDb
  ? createMemoryModel('Patient', {
      defaults: { allergies: [], conditions: [], version: 1, fieldVersions: {} },
      timestamps: true,
      uniqueIndexes: [['id']],
    })
  : (mongoose.models.Patient || mongoose.model('Patient', patientSchema));
