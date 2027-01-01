import { validVisitNote } from '../../../shared/visit/validateNote.js';
import { VisitNote } from '../models/VisitNote.js';
import { Change } from '../models/Change.js';
import { GENESIS_HASH, hashChange } from './hashChain.js';

export async function saveVisitNote(change, user, patient) {
  const note = change.value;
  if (!validVisitNote(note) || note.patientId !== patient.id || note.id !== change.recordId ||
      change.field !== '*' || change.op !== 'create') return null;
  if (note.appointmentId) {
    const { Appointment } = await import('../models/Appointment.js');
    if (!(await Appointment.exists({ id: note.appointmentId, patientId: patient.id }))) return null;
  }
  const existing = await VisitNote.findOne({ id: note.id }).lean();
  if (existing) {
    const prior = await Change.findOne({ entity: 'note', recordId: note.id, patientId: patient.id }).lean();
    // A note is immutable. Only retry the original change after an interrupted append.
    if (prior) return null;
    const fields = ['id','patientId','appointmentId','question','diagnosis','note','changes','overrideReason','caregiverAgreedAt','sharedConsentAt','confirmedAt'];
    return existing.patientId === patient.id && fields.every((key) =>
      JSON.stringify(existing[key]) === JSON.stringify(note[key])) ? existing : null;
  }
  let saved;
  try {
    saved = await VisitNote.create({ id: note.id, patientId: patient.id, appointmentId: note.appointmentId,
      question: note.question, diagnosis: note.diagnosis, note: note.note, changes: note.changes,
      overrideReason: note.overrideReason, caregiverAgreedAt: note.caregiverAgreedAt, sharedConsentAt: note.sharedConsentAt, confirmedAt: note.confirmedAt,
      createdBy: user.id });
  } catch (error) {
    if (error.code !== 11000) throw error;
    return null;
  }
  return saved;
}

// Append the same change used for other patient history entries.
export async function appendNoteChange(change, user, patient) {
  const prior = await Change.findOne({ patientId: patient.id }).sort({ cursor: -1 });
  const prevHash = prior?.hash || GENESIS_HASH;
  const saved = { ...change, userId: user.id, prevHash };
  await Change.create({ ...saved, patientId: patient.id, cursor: (prior?.cursor || 0) + 1,
    hash: hashChange(saved, prevHash) });
}
