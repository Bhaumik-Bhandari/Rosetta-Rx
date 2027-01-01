/**
 * @file client/src/features/safety/bagCheck.js - Checks temporary bag medicines against the saved list.
 * @explain Pure and offline. Missing units or frequency stay empty so that the engine reports them; nothing is guessed or saved.
 * @dependsOn engine/runChecks.js
 * @usedBy BagCheckPage.jsx
 * @status real
 */
import { runChecks } from '../../engine/runChecks.js';

const positive = (value) => Number.isFinite(Number(value)) && Number(value) > 0;

// frequency: '' (not known), '1' to '4' times a day, or 'sos' (as needed).
export function makeBagItem({ id, name, drug, units = '', frequency = '', maxDoses = '' }) {
  const asNeeded = frequency === 'sos';
  const dose = { asNeeded };
  if (positive(units)) dose.perTakeCount = Number(units);
  if (!asNeeded && positive(frequency)) dose.timesPerDay = Number(frequency);
  if (asNeeded && positive(maxDoses)) dose.maxDosesPerDay = Number(maxDoses);
  const brandName = drug ? drug.brand : String(name || '').trim();
  return {
    id, rawText: brandName, brandName,
    ...(drug ? { resolvedDrugId: drug.drugId } : {}),
    salts: drug?.salts || [], dose, status: 'active', readStatus: 'confirmed',
  };
}

// Confirmed, non-stopped medicines. 'unsure' stays in the checks.
export function savedItems(records) {
  return records.filter((record) => record.status === 'confirmed')
    .flatMap((record) => record.items || [])
    .filter((item) => item && item.status !== 'stopped');
}

export function checkBag(patient, saved, bag, kb) {
  const before = runChecks(patient, saved, kb);
  const after = runChecks(patient, [...saved, ...bag], kb);
  const bagIds = new Set(bag.map((item) => item.id));
  return {
    warnings: after.warnings.filter((warning) => warning.medicineIds.some((id) => bagIds.has(id))),
    // Notes without a medicineId apply to the whole check (age, allergy text).
    notes: after.notes,
    coverage: after.coverage,
    savedWarningCount: before.warnings.length,
  };
}
