/** @file server/src/models/Appointment.js - Stores demo appointment requests and status. @owner A @author A (written with ChatGPT during the foundation task) @explain UUID identifiers match client-created records, and the unique doctor/start pair prevents double booking. Status and notes stay in the same record for the thin prototype. @dependsOn mongoose @usedBy appointment route and booking service @contract shared/schemas/appointment.schema.json @status real @nextOwner B */
import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  patientId: { type: String, required: true, index: true },
  doctorId: { type: String, required: true },
  doctorName: String,
  samePhone: { type: Boolean, default: false },
  slotStart: { type: String, required: true },
  slotEnd: { type: String, required: true },
  mode: { type: String, enum: ['video', 'inperson'], required: true },
  status: { type: String, enum: ['requested', 'confirmed', 'completed', 'cancelled'], default: 'requested' },
  prescriptionId: String,
  reason: String,
  doctorNotes: String,
  createdBy: { type: String, required: true },
  version: { type: Number, default: 1 },
}, { timestamps: true, versionKey: false });
appointmentSchema.index({ doctorId: 1, slotStart: 1 }, { unique: true });

import { usingMemoryDb } from '../db.js';
import { createMemoryModel } from '../memoryModel.js';

export const Appointment = usingMemoryDb
  ? createMemoryModel('Appointment', {
      defaults: { samePhone: false, status: 'requested', version: 1 },
      timestamps: true,
      uniqueIndexes: [['id'], ['doctorId', 'slotStart']],
    })
  : (mongoose.models.Appointment || mongoose.model('Appointment', appointmentSchema));
