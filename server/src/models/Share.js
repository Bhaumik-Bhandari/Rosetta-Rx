/** @file server/src/models/Share.js - Stores explicit patient-to-doctor access grants. @owner A @author A (written with ChatGPT during the foundation task) @explain A share lets a patient authorize a doctor to view a case without an appointment. Each grant can be removed by the patient who created it. @dependsOn mongoose @usedBy share routes and doctor role scoping @contract API list in docs/CONTRACTS.md @status real @nextOwner B */
import mongoose from 'mongoose';

const shareSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  patientId: { type: String, required: true, index: true },
  doctorId: { type: String, required: true },
  createdBy: { type: String, required: true },
  createdAt: { type: String, required: true },
}, { versionKey: false });
shareSchema.index({ patientId: 1, doctorId: 1 }, { unique: true });

export const Share = mongoose.models.Share || mongoose.model('Share', shareSchema);
