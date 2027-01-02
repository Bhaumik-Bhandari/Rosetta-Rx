/** Demo ingredient totals. Shared report fields remain unchanged. */
export const normalizeIngredient = (value) => typeof value === 'string' ? value.trim().toLowerCase() : '';
export const positiveNumber = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;

// Return null when the date cannot establish an adult age.
export function patientAge(patient, today = new Date()) {
  const value = patient?.dob;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const dob = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(dob.getTime()) || dob.toISOString().slice(0, 10) !== value) return null;
  let age = today.getUTCFullYear() - dob.getUTCFullYear();
  if (today.getUTCMonth() < dob.getUTCMonth() ||
      (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() < dob.getUTCDate())) age--;
  return age >= 0 && age <= 130 ? age : null;
}

export function isUnder18(patient, today = new Date()) {
  const age = patientAge(patient, today);
  return age !== null && age < 18;
}

export function ingredientTotals(items, patient, kb) {
  const totals = new Map();
  const age = patientAge(patient);
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || item.status === 'stopped') continue;
    const drug = (kb?.drugs || []).find((row) => row.drugId === item.resolvedDrugId);
    for (const salt of item.salts || []) {
      const key = normalizeIngredient(salt.salt);
      if (!key) continue;
      const entry = totals.get(key) || { salt: key, items: [], total: 0, incomplete: false };
      if (!entry.items.includes(item.id)) entry.items.push(item.id);
      const dose = item.dose || {};
      const frequency = dose.asNeeded ? dose.maxDosesPerDay : dose.timesPerDay;
      const amount = salt.strengthMg * dose.perTakeCount * frequency;
      if (!positiveNumber(salt.strengthMg) || !positiveNumber(dose.perTakeCount) ||
          !positiveNumber(frequency) || !Number.isFinite(amount) ||
          !Number.isFinite(entry.total + amount)) entry.incomplete = true;
      else entry.total += amount;
      if (age !== null && age >= 18 && drug) {
        const limit = Object.entries(drug.maxDailyMgBySalt || {}).find(([name]) => normalizeIngredient(name) === key)?.[1];
        if (positiveNumber(limit)) {
          if (entry.limit === undefined || limit < entry.limit) {
            entry.limit = limit;
            entry.limitUnreviewed = drug.verified !== true;
          } else if (limit === entry.limit && drug.verified === true) entry.limitUnreviewed = false;
        }
      }
      totals.set(key, entry);
    }
  }
  return [...totals.values()];
}

// When a dose is missing, totalDailyMg holds only the known part (a minimum)
// and the entry is marked incomplete. A duplicate must never be hidden.
export function findDuplicates(items, patient, kb) {
  return ingredientTotals(items, patient, kb)
    .map(({ salt, items: ids, total, limit, incomplete }) => ({
      salt, items: ids, totalDailyMg: total,
      ...(limit === undefined ? {} : { limitMg: limit }),
      exceedsLimit: limit !== undefined && total > limit,
      ...(incomplete ? { incomplete: true } : {})
    }))
    .filter((entry) => entry.items.length > 1 || entry.exceedsLimit);
}
