/** Match only supplied interaction rows and explicit allergy names. */
import { Severity } from '../../../shared/constants/enums.js';
import { normalizeIngredient } from './duplicates.js';

export function isUnreviewedInteraction(hit, kb) {
  const a = normalizeIngredient(hit.a), b = normalizeIngredient(hit.b);
  return !(kb?.interactions || []).some((row) => {
    const x = normalizeIngredient(row.a), y = normalizeIngredient(row.b);
    return row.verified === true && row.source === hit.source && row.severity === hit.severity &&
      ((a === x && b === y) || (a === y && b === x));
  });
}

export function findInteractions(items, kb) {
  const hits = [];
  const seen = new Set();
  const active = (items || []).filter((item) => item && item.status !== 'stopped');
  const rows = kb?.interactions || [];
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      for (const first of active[i].salts || []) for (const second of active[j].salts || []) {
        const a = normalizeIngredient(first.salt);
        const b = normalizeIngredient(second.salt);
        if (!a || !b) continue;
        for (const row of rows) {
          const x = normalizeIngredient(row.a), y = normalizeIngredient(row.b);
          if (!x || !y || !((x === a && y === b) || (x === b && y === a))) continue;
          const key = JSON.stringify([active[i].id, active[j].id, ...[x, y].sort()]);
          if (seen.has(key)) continue;
          seen.add(key);
          hits.push({ a: row.a, b: row.b, severity: row.severity, mechanism: row.mechanism,
            source: row.source, ...(row.spacingHours !== undefined ? { spacingHours: row.spacingHours } : {}),
            itemIds: [active[i].id, active[j].id] });
        }
      }
    }
  }
  return hits.sort((a, b) => Severity.indexOf(b.severity) - Severity.indexOf(a.severity));
}

export function findAllergyHits(items, patient, kb) {
  const allergies = [...new Set((patient?.allergies || []).map(normalizeIngredient).filter(Boolean))];
  const classesOf = new Map((kb?.ingredients || []).map((row) =>
    [normalizeIngredient(row.name), (row.classIds || []).map(normalizeIngredient)]));
  return (items || []).filter((item) => item && item.status !== 'stopped').flatMap((item) => {
    const names = new Set([item.brandName, ...(item.salts || []).map((salt) => salt.salt)]
      .map(normalizeIngredient).filter(Boolean));
    for (const salt of item.salts || [])
      for (const classId of classesOf.get(normalizeIngredient(salt.salt)) || []) names.add(classId);
    return allergies.filter((allergen) => names.has(allergen)).map((allergen) => ({ allergen, itemId: item.id }));
  });
}
