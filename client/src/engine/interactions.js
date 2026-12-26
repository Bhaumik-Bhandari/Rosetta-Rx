/**
 * @file client/src/engine/interactions.js - Looks up pairs in the supplied demo interaction rows.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This lookup compares ingredient names against the provided illustrative rows. It returns the matching item ids so a review screen can show the source lines.
 * @dependsOn shared/constants/enums.js
 * @usedBy client/src/engine/safetyReport.js
 * @contract shared/schemas/safetyReport.schema.json
 * @status STUB v0 - owner C will deepen; keep exports
 */
import { Severity } from '../../../shared/constants/enums.js';

export function findInteractions(items, kb) {
  const hits = [];
  const rows = kb?.interactions || [];
  for (let i = 0; i < (items || []).length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      for (const first of items[i].salts || []) for (const second of items[j].salts || []) {
        const a = String(first.salt).toLowerCase();
        const b = String(second.salt).toLowerCase();
        const row = rows.find((entry) => (entry.a.toLowerCase() === a && entry.b.toLowerCase() === b) || (entry.a.toLowerCase() === b && entry.b.toLowerCase() === a));
        if (row) hits.push({ a: row.a, b: row.b, severity: row.severity, mechanism: row.mechanism, source: row.source, ...(row.spacingHours ? { spacingHours: row.spacingHours } : {}), itemIds: [items[i].id, items[j].id] });
      }
    }
  }
  return hits.sort((a, b) => Severity.indexOf(b.severity) - Severity.indexOf(a.severity));
}

export function findAllergyHits(items, patient) {
  const allergies = (patient?.allergies || []).map((value) => String(value).trim().toLowerCase()).filter(Boolean);
  return (items || []).flatMap((item) => {
    const names = [item.brandName, ...(item.salts || []).map((salt) => salt.salt)].filter(Boolean).map((value) => value.toLowerCase());
    return allergies.filter((allergen) => names.includes(allergen)).map((allergen) => ({ allergen, itemId: item.id }));
  });
}
