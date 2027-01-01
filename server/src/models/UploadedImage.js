import mongoose from 'mongoose';
const schema = new mongoose.Schema({ filename: { type: String, unique: true, required: true },
  patientId: { type: String, index: true, required: true }, consentAt: { type: Date, required: true }
}, { timestamps: true, versionKey: false });
export const UploadedImage = mongoose.models.UploadedImage || mongoose.model('UploadedImage', schema);
