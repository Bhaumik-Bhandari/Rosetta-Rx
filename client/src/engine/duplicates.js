/**
 * @file duplicates.js
 * @owner C
 * @explain Calculates demo daily ingredient totals.
 * Missing values are handled by safetyReport.js.
 */

function normalizeSalt(value) {
  return String(value ?? '').trim().toLowerCase();
}

function positiveNumber(value) {
  return typeof value === 'number'
    && Number.isFinite(value)
    && value > 0;
}

export function isUnder18(patient, today = new Date()) {
  if (!patient?.dob) return false;

  const dob = new Date(patient.dob);
  if (Number.isNaN(dob.getTime())) return false;

  let age = today.getUTCFullYear() - dob.getUTCFullYear();

  const monthDifference = today.getUTCMonth() - dob.getUTCMonth();

  if (
    monthDifference < 0
    || (monthDifference === 0 && today.getUTCDate() < dob.getUTCDate())
  ) {
    age -= 1;
  }

  return age >= 0 && age < 18;
}

export function findDuplicates(items, patient, kb) {
  const totals = new Map();
  const skipAdultLimits = isUnder18(patient);

  for (const item of Array.isArray(items) ? items : []) {
    if (item.status === 'stopped') continue;

    const drug = (kb?.drugs || []).find(
      (row) => row.drugId === item.resolvedDrugId
    );

    const dose = item.dose || {};

    for (const salt of item.salts || []) {
      const key = normalizeSalt(salt.salt);
      if (!key) continue;

      const entry = totals.get(key) || {
        salt: key,
        totalDailyMg: 0,
        items: [],
        incomplete: false
      };

      if (!entry.items.includes(item.id)) {
        entry.items.push(item.id);
      }

      // This schema has no maximum daily PRN dose.
      // Do not calculate a total from a guessed frequency.
      if (
        dose.asNeeded
        || !positiveNumber(salt.strengthMg)
        || !positiveNumber(dose.perTakeCount)
        || !positiveNumber(dose.timesPerDay)
      ) {
        entry.incomplete = true;
      } else {
        const amount =
          salt.strengthMg
          * dose.perTakeCount
          * dose.timesPerDay;

        if (Number.isFinite(amount)) {
          entry.totalDailyMg += amount;
        } else {
          entry.incomplete = true;
        }
      }

      if (!skipAdultLimits) {
        const limits = drug?.maxDailyMgBySalt || {};

        const matchingKey = Object.keys(limits).find(
          (name) => normalizeSalt(name) === key
        );

        const limit = limits[matchingKey];

        if (positiveNumber(limit)) {
          entry.limitMg = entry.limitMg === undefined
            ? limit
            : Math.min(entry.limitMg, limit);
        }
      }

      totals.set(key, entry);
    }
  }

  return [...totals.values()]
    // A partial total must not be presented as a complete total.
    .filter((entry) => !entry.incomplete)
    .map(({ incomplete, ...entry }) => ({
      ...entry,
      exceedsLimit:
        entry.limitMg !== undefined
        && entry.totalDailyMg > entry.limitMg
    }))
    .filter(
      (entry) => entry.items.length > 1 || entry.exceedsLimit
    );
}