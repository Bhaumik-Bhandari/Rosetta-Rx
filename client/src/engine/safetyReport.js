/** Compose the existing demo report contract without inventing missing data. */
import { Severity } from '../../../shared/constants/enums.js';
import { findDuplicates, ingredientTotals, patientAge, positiveNumber, normalizeIngredient } from './duplicates.js';
import { findInteractions, findAllergyHits, isUnreviewedInteraction } from './interactions.js';
import { buildSchedule } from './scheduler.js';

export const UNREVIEWED_DATA_REASON = 'Medicine or interaction data has not been reviewed.';

export function buildSafetyReport(prescriptions, patient, kb) {
  const items = (Array.isArray(prescriptions) ? prescriptions : [])
    .flatMap((record) => Array.isArray(record?.items) ? record.items : [])
    .filter((item) => item && item.status !== 'stopped');
  const duplicates = findDuplicates(items, patient, kb);
  const interactions = findInteractions(items, kb);
  const allergyHits = findAllergyHits(items, patient, kb);
  // Pending lines and as-needed doses cannot be scheduled as confirmed doses.
  const { schedule, unresolved } = buildSchedule(
    items.filter((item) => item.readStatus === 'confirmed' && !item.dose?.asNeeded), interactions);
  const add = (itemId, reason) => {
    if (!unresolved.some((entry) => entry.itemId === itemId && entry.reason === reason)) unresolved.push({ itemId, reason });
  };
  for (const hit of interactions) {
    if (isUnreviewedInteraction(hit, kb))
      for (const id of hit.itemIds) add(id, UNREVIEWED_DATA_REASON);
  }
  const age = patientAge(patient);
  const matchedAllergies = new Set(allergyHits.map((hit) => hit.allergen));
  const knownNames = new Set(items.flatMap((item) => [item.brandName, ...(item.salts || []).map((s) => s.salt)])
    .map(normalizeIngredient).filter(Boolean));
  for (const item of items) {
    const drug = (kb?.drugs || []).find((row) => row.drugId === item.resolvedDrugId);
    if (!drug || !item.salts?.length || item.readStatus !== 'confirmed')
      add(item.id, 'Item needs human confirmation or a demo knowledge-base match.');
    if (drug && drug.verified !== true) add(item.id, UNREVIEWED_DATA_REASON);
    const dose = item.dose || {};
    if (!item.salts?.length || item.salts.some((s) => !normalizeIngredient(s.salt) || !positiveNumber(s.strengthMg)) ||
        !positiveNumber(dose.perTakeCount) || !positiveNumber(dose.asNeeded ? dose.maxDosesPerDay : dose.timesPerDay))
      add(item.id, 'Cannot calculate a complete daily total from the available dose information.');
    if (age === null) add(item.id, 'Adult demo limit checks skipped because patient age is unknown.');
    else if (age < 18) add(item.id, 'Adult demo limit checks were skipped for this patient.');
    else if (drug && (item.salts || []).some((salt) =>
      !Object.entries(drug.maxDailyMgBySalt || {}).some(([name, limit]) =>
        normalizeIngredient(name) === normalizeIngredient(salt.salt) && positiveNumber(limit))))
      add(item.id, 'No demo daily limit is available for one or more ingredients.');
  }
  for (const entry of ingredientTotals(items, patient, kb)) {
    if (entry.limitUnreviewed && entry.limit !== undefined)
      for (const id of entry.items) add(id, UNREVIEWED_DATA_REASON);
    if (entry.incomplete && entry.items.length > 1)
      for (const id of entry.items) add(id, 'Repeated ingredient: ' + entry.salt + '. Cannot calculate a complete daily total.');
  }
  // Allergy text that matches no known name cannot be checked with this schema.
  const unknownAllergies = (patient?.allergies || []).map(normalizeIngredient)
    .filter((name) => name && !knownNames.has(name) && !matchedAllergies.has(name));
  if (unknownAllergies.length)
    for (const item of items) add(item.id, 'Cannot check one or more recorded allergies against available ingredient names.');
  let overallSeverity = interactions.reduce((highest, hit) =>
    Severity.indexOf(hit.severity) > Severity.indexOf(highest) ? hit.severity : highest, 'none');
  if (allergyHits.length || duplicates.some((entry) => entry.exceedsLimit)) overallSeverity = 'severe';
  const needsReview = Boolean(unresolved.length || allergyHits.length || duplicates.length ||
    ['moderate', 'severe'].includes(overallSeverity));
  return { generatedAt: new Date().toISOString(), duplicates, interactions, allergyHits, schedule, unresolved, overallSeverity, needsReview };
}
