import { basename, resolve } from 'node:path';
import { unlink } from 'node:fs/promises';
import { VisitNote } from '../models/VisitNote.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { Change } from '../models/Change.js';
import { Conflict } from '../models/Conflict.js';
import { Appointment } from '../models/Appointment.js';
import { Share } from '../models/Share.js';
import { UploadedImage } from '../models/UploadedImage.js';
import { DeletedPatient } from '../models/DeletedPatient.js';
import { config } from '../config/index.js';

export async function deletePatientData(id, createdBy) {
  // Keep the patient available for an authorized retry if file cleanup fails.
  await DeletedPatient.updateOne({ id }, { $setOnInsert: { id, createdBy } }, { upsert: true });
  const uploads = await UploadedImage.find({ patientId: id }).lean();
  const prescriptions = await Prescription.find({ patientId: id }).select('imageRef').lean();
  for (const imageRef of new Set([...prescriptions.map((p) => p.imageRef), ...uploads.map((u) => u.filename)])) {
    if (typeof imageRef === 'string' && imageRef === basename(imageRef) &&
        /^[0-9a-f-]{36}\.(png|jpg|webp)$/i.test(imageRef)) {
      await unlink(resolve(config.uploadDir, imageRef)).catch((error) => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
  }
  await Promise.all([
    Prescription.deleteMany({ patientId: id }), Change.deleteMany({ patientId: id }),
    Conflict.deleteMany({ patientId: id }), Appointment.deleteMany({ patientId: id }),
    VisitNote.deleteMany({ patientId: id }), Share.deleteMany({ patientId: id }), UploadedImage.deleteMany({ patientId: id })
  ]);
  await Patient.deleteOne({ id });
}
