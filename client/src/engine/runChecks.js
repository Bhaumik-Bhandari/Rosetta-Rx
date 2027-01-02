/** Spec section 5: one check for a patient's whole medicine list. Pure and offline; saves nothing. */
import { ingredientTotals, patientAge, positiveNumber, normalizeIngredient as norm } from './duplicates.js';
import { findInteractions, findAllergyHits, isUnreviewedInteraction } from './interactions.js';

const APP_RULE = 'app-rule';

export function runChecks(patient, items, kb) {
  // 'active' and 'unsure' are checked; 'stopped' is skipped.
  const list = (Array.isArray(items) ? items : []).filter((item) => item && item.status !== 'stopped');
  const drugs = kb?.drugs || [];
  const drugOf = (item) => drugs.find((drug) => drug.drugId === item.resolvedDrugId);
  const warnings = [];
  const notes = [];
  const partly = new Set();
  const warn = (type, medicineIds, messageKey, values, source) =>
    warnings.push({ type, medicineIds, messageKey, values, source });
  const note = (messageKey, medicineId) => {
    notes.push(medicineId === undefined ? { messageKey } : { medicineId, messageKey });
  };
  const markUnreviewed = (ids) => {
    for (const id of ids) {
      partly.add(id);
      if (!notes.some((n) => n.medicineId === id && n.messageKey === 'check.unreviewedData'))
        note('check.unreviewedData', id);
    }
  };

  for (const entry of ingredientTotals(list, patient, kb)) {
    const values = { ingredient: entry.salt, totalMg: entry.total, ...(entry.incomplete ? { incomplete: 'yes' } : {}) };
    if (entry.items.length > 1) warn('duplicate', entry.items, 'check.duplicate', values, APP_RULE);
    if (entry.limit !== undefined && entry.total > entry.limit) {
      // Name the source of the row that supplied the limit actually used.
      const row = drugs.find((drug) => Object.entries(drug.maxDailyMgBySalt || {})
        .some(([name, limit]) => norm(name) === entry.salt && limit === entry.limit));
      warn('daily_limit', entry.items, entry.incomplete ? 'check.dailyLimitAtLeast' : 'check.dailyLimit',
        { ...values, limitMg: entry.limit }, row?.source || APP_RULE);
      if (entry.limitUnreviewed) markUnreviewed(entry.items);
    }
  }

  for (const hit of findInteractions(list, kb)) {
    warn('interaction', hit.itemIds, 'check.interaction',
      { a: hit.a, b: hit.b, severity: hit.severity }, hit.source);
    if (isUnreviewedInteraction(hit, kb)) markUnreviewed(hit.itemIds);
  }

  const allergyHits = findAllergyHits(list, patient, kb);
  for (const hit of allergyHits) {
    warn('allergy', [hit.itemId], 'check.allergy', { allergen: hit.allergen }, 'patient-record');
  }

  const ingredients = new Map((kb?.ingredients || []).map((row) => [norm(row.name), row]));
  const classIds = new Set([...ingredients.values()].flatMap((row) => (row.classIds || []).map(norm)));

  // Text that is not a known ingredient, class or match cannot be checked.
  const known = new Set([
    ...[...drugs, ...list].flatMap((row) => (row.salts || []).map((s) => norm(s.salt))),
    ...ingredients.keys(),
    ...classIds,
    ...allergyHits.map((hit) => hit.allergen)
  ].filter(Boolean));
  const unknownAllergies = (patient?.allergies || []).map(norm).filter((name) => name && !known.has(name));
  if (unknownAllergies.length) note('check.unknownAllergy');
  // A class allergy needs reviewed class data for every ingredient.
  const hasClassAllergy = (patient?.allergies || []).map(norm)
    .some((name) => classIds.has(name) && !ingredients.has(name));

  const age = patientAge(patient);
  if (age === null) note('check.limitsSkippedAgeUnknown');
  else if (age < 18) note('check.limitsSkippedUnder18');

  const coverage = {};
  for (const item of list) {
    const salts = (item.salts || []).filter((s) => norm(s.salt));
    if (!salts.length) {
      coverage[item.id] = 'not_checked';
      note('check.noIngredients', item.id);
      continue;
    }
    const drug = drugOf(item);
    const dose = item.dose || {};
    if (!positiveNumber(dose.perTakeCount) ||
        !positiveNumber(dose.asNeeded ? dose.maxDosesPerDay : dose.timesPerDay) ||
        (item.salts || []).some((s) => !norm(s.salt) || !positiveNumber(s.strengthMg))) {
      partly.add(item.id);
      note('check.cannotCalculate', item.id);
    }
    if (!drug) { partly.add(item.id); note('check.userEntered', item.id); }
    else {
      const productSalts = drug.salts || [];
      const sameAsProduct = salts.length === productSalts.length && salts.every((s) => productSalts
        .some((p) => norm(p.salt) === norm(s.salt) && p.strengthMg === s.strengthMg));
      if (!sameAsProduct) { partly.add(item.id); note('check.differsFromProduct', item.id); }
      if (drug.verified !== true) markUnreviewed([item.id]);
      if (age !== null && age >= 18 && salts.some((s) => !Object.entries(drug.maxDailyMgBySalt || {})
        .some(([name, limit]) => norm(name) === norm(s.salt) && positiveNumber(limit)))) {
        partly.add(item.id);
        note('check.noLimit', item.id);
      }
    }
    if (hasClassAllergy && salts.some((s) => {
      const row = ingredients.get(norm(s.salt));
      return !row?.classIds?.length || !row.reviewedBy || !row.reviewedOn;
    })) { partly.add(item.id); note('check.cannotCheckAllergy', item.id); }
    if (item.readStatus !== 'confirmed') { partly.add(item.id); note('check.unconfirmed', item.id); }
    const incompleteCheck = age === null || age < 18 || unknownAllergies.length > 0;
    coverage[item.id] = partly.has(item.id) || incompleteCheck ? 'partly_checked' : 'checked';
  }

  return { warnings, coverage, notes };
}
