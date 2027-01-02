/**
 * @file client/src/features/safety/bagCheck.js - Checks temporary bag medicines against the saved list.
 * @explain Pure and offline. Missing units or frequency stay empty so that the engine reports them; nothing is guessed or saved.
 * @dependsOn engine/runChecks.js
 * @usedBy BagCheckPage.jsx
 * @status real
 */
import { runChecks } from '../../engine/runChecks.js';

const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const positive = (value) => Number.isFinite(Number(value)) && Number(value) > 0;

// Suggestions are local and unverified until the person selects a product.
export function suggestBagProducts(text, drugs) {
  const words = new Set(normalize(text).split(' ').filter(Boolean));
  if (!words.size) return [];
  return drugs.map((drug) => {
    const names = [drug.brand, ...(drug.aliases || [])].map(normalize).filter(Boolean);
    const score = Math.max(0, ...names.map((name) => {
      if ((' ' + [...words].join(' ') + ' ').includes(' ' + name + ' ')) return 1;
      const parts = name.split(' ');
      return parts.filter((part) => words.has(part)).length / parts.length * 0.7;
    }));
    return { drug, score };
  }).filter((entry) => entry.score >= 0.7).sort((a, b) => b.score - a.score).slice(0, 5);
}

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

export function sameBagProduct(first, second) {
  if (first.resolvedDrugId && second.resolvedDrugId) return first.resolvedDrugId === second.resolvedDrugId;
  return normalize(first.brandName) === normalize(second.brandName);
}

export function readerText(result) {
  if (!Array.isArray(result?.lines)) return '';
  return result.lines.slice(0, 30).filter((line) => typeof line?.text === 'string')
    .map((line) => line.text.slice(0, 300)).join(' ').trim();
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
