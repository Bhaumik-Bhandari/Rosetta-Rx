import { parseFrequency } from '../../engine/index.js';

export function makeManualMedicine({ name, drug, frequency, ingredient, strength, units, maxDoses, status, food }, id) {
  const enteredName = String(name || '').trim();
  const parsed = parseFrequency(frequency);
  const count = Number(units);
  const maximum = Number(maxDoses);
  if (!enteredName || !parsed || !Number.isFinite(count) || count <= 0 ||
      !['active','stopped','unsure'].includes(status) ||
      (parsed.asNeeded && maxDoses !== '' && (!Number.isInteger(maximum) || maximum < 1 || maximum > 24))) return null;
  const customName = String(ingredient || '').trim();
  const mg = Number(strength);
  if (!drug && strength !== '' && (!customName || !Number.isFinite(mg) || mg <= 0)) return null;
  return {
    id, rawText: enteredName + ' ' + frequency.trim(),
    ...(drug ? { resolvedDrugId: drug.drugId, brandName: drug.brand } : {}),
    salts: drug ? drug.salts : customName ? [{ salt: customName, ...(strength !== '' ? { strengthMg: mg } : {}) }] : [],
    dose: { perTakeCount: count, timesPerDay: parsed.timesPerDay, pattern: parsed.slots, asNeeded: parsed.asNeeded,
      ...(parsed.durationDays ? { durationDays: parsed.durationDays } : {}),
      ...(parsed.asNeeded && maxDoses !== '' ? { maxDosesPerDay: maximum } : {}) },
    status, ...(food ? { food } : {}), readConfidence: 1,
    candidates: drug ? [{ drugId: drug.drugId, label: drug.brand, score: 1 }] : [], readStatus: 'pending'
  };
}
