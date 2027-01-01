import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  id: { type: String, unique: true, required: true },
  createdBy: { type: String, required: true },
  deletedAt: { type: Date, default: Date.now }
}, { versionKey: false });
export const DeletedPatient = mongoose.models.DeletedPatient || mongoose.model('DeletedPatient', schema);
