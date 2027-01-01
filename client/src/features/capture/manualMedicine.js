import { parseFrequency } from '../../engine/index.js';
import { Slot } from '../../../../shared/constants/enums.js';

export function makeManualMedicine({ name, drug, frequency = '', ingredient = '', strength = '',
  ingredients, slots, units, maxDoses = '', status, food }, id) {
  const enteredName = String(name || '').trim();
  const parsed = parseFrequency(frequency);
  const selected = Array.isArray(slots) ? [...new Set(slots)] : [];
  if (selected.some((slot) => !Slot.includes(slot))) return null;
  const asNeeded = Boolean(parsed?.asNeeded);
  const pattern = asNeeded ? [] : selected.length ? Slot.filter((slot) => selected.includes(slot)) : parsed?.slots;
  const count = Number(units);
  const maximum = Number(maxDoses);
  if (!enteredName || (!asNeeded && !pattern?.length) || !Number.isFinite(count) || count <= 0 ||
      !['active','stopped','unsure'].includes(status) ||
      (asNeeded && maxDoses !== '' && (!Number.isInteger(maximum) || maximum < 1 || maximum > 24))) return null;
  const rows = Array.isArray(ingredients) ? ingredients : [{ name: ingredient, strength }];
  const salts = [];
  if (!drug) {
    for (const row of rows) {
      const salt = String(row.name || '').trim();
      const raw = String(row.strength ?? '').trim();
      if (!salt && !raw) continue;
      if (!salt || (raw && (!Number.isFinite(Number(raw)) || Number(raw) <= 0))) return null;
      if (salts.some((s) => s.salt.toLowerCase() === salt.toLowerCase())) return null;
      salts.push({ salt, ...(raw ? { strengthMg: Number(raw) } : {}) });
    }
  }
  return {
    id, rawText: enteredName + (frequency.trim() ? ' ' + frequency.trim() : ''),
    ...(drug ? { resolvedDrugId: drug.drugId, brandName: drug.brand } : {}),
    salts: drug ? drug.salts : salts,
    dose: { perTakeCount: count, timesPerDay: asNeeded ? 0 : pattern.length, pattern, asNeeded,
      ...(parsed?.durationDays ? { durationDays: parsed.durationDays } : {}),
      ...(asNeeded && maxDoses !== '' ? { maxDosesPerDay: maximum } : {}) },
    status, ...(food ? { food } : {}), readConfidence: 1,
    candidates: drug ? [{ drugId: drug.drugId, label: drug.brand, score: 1 }] : [], readStatus: 'pending'
  };
}
