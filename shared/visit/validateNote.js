const actions = ['continue', 'change', 'stop', 'add'];
const timestamp = (value) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const noteFields = new Set(['id','patientId','appointmentId','question','diagnosis','note','changes',
  'overrideReason','sharedConsentAt','caregiverAgreedAt','confirmedAt']);

function validMedicine(medicine) {
  const dose = medicine?.dose;
  return medicine && text(medicine.id, 100) && text(medicine.rawText, 500) &&
    medicine.readStatus === 'confirmed' && Array.isArray(medicine.salts) &&
    medicine.salts.every((salt) => salt && text(salt.salt, 200) &&
      (salt.strengthMg === undefined || (Number.isFinite(salt.strengthMg) && salt.strengthMg > 0))) &&
    dose && Number.isFinite(dose.perTakeCount) && dose.perTakeCount > 0 &&
    Number.isInteger(dose.timesPerDay) && dose.timesPerDay >= 0 && dose.timesPerDay <= 24 &&
    typeof dose.asNeeded === 'boolean' &&
    (!dose.pattern || (Array.isArray(dose.pattern) && dose.pattern.every((slot) =>
      ['morning','afternoon','evening','night'].includes(slot))));
}

export function validVisitNote(note) {
  if (!note || Object.keys(note).some((key) => !noteFields.has(key)) ||
      !text(note.id, 100) || !text(note.patientId, 100) || !text(note.note, 4000) ||
      !timestamp(note.sharedConsentAt) || !timestamp(note.confirmedAt) ||
      !Array.isArray(note.changes) || note.changes.length > 100) return false;
  if (note.diagnosis !== undefined && (typeof note.diagnosis !== 'string' || note.diagnosis.length > 300)) return false;
  if (note.question !== undefined && (typeof note.question !== 'string' || note.question.length > 1000)) return false;
  if (note.overrideReason !== undefined && !text(note.overrideReason, 1000)) return false;
  if (note.caregiverAgreedAt !== undefined && !timestamp(note.caregiverAgreedAt)) return false;
  if (note.appointmentId !== undefined && !text(note.appointmentId, 100)) return false;
  const seen = new Set();
  const proposed = new Set();
  return note.changes.every((change) => {
    if (!change || !actions.includes(change.action)) return false;
    if (change.action !== 'add') {
      if (!text(change.medicineId, 100) || seen.has(change.medicineId)) return false;
      seen.add(change.medicineId);
    }
    if (['change', 'add'].includes(change.action)) {
      if (!validMedicine(change.medicine) || proposed.has(change.medicine.id) ||
          change.medicine.id === change.medicineId) return false;
      proposed.add(change.medicine.id);
    }
    return true;
  });
}
