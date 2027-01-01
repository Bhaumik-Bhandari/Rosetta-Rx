/**
 * @file safetyReport.js
 * @owner C
 * @explain Combines demo checks and reports unresolved information.
 */

import { Severity } from '../../../shared/constants/enums.js';
import { findDuplicates, isUnder18 } from './duplicates.js';
import {
  findInteractions,
  findAllergyHits
} from './interactions.js';
import { buildSchedule } from './scheduler.js';

function positiveNumber(value) {
  return typeof value === 'number'
    && Number.isFinite(value)
    && value > 0;
}

export function buildSafetyReport(prescriptions, patient, kb) {
  const items = (Array.isArray(prescriptions) ? prescriptions : [])
    .flatMap((record) =>
      Array.isArray(record?.items) ? record.items : []
    )
    .filter((item) => item.status !== 'stopped');

  const duplicates = findDuplicates(items, patient, kb);

  const interactions = findInteractions(items, kb);

  const allergyHits = findAllergyHits(items, patient);

  const { schedule, unresolved } = buildSchedule(
    items.filter((item) => !item.dose?.asNeeded),
    interactions
  );

  const skipAdultLimits = isUnder18(patient);

  function addUnresolved(itemId, reason) {
    if (!unresolved.some(
      (entry) => entry.itemId === itemId && entry.reason === reason
    )) {
      unresolved.push({ itemId, reason });
    }
  }

  for (const item of items) {
    const drug = (kb?.drugs || []).find(
      (row) => row.drugId === item.resolvedDrugId
    );

    if (
      !drug
      || !item.salts?.length
      || item.readStatus !== 'confirmed'
    ) {
      addUnresolved(
        item.id,
        'Item needs human confirmation or a demo knowledge-base match.'
      );
    }

    const dose = item.dose || {};

    const missingStrength = (item.salts || []).some(
      (salt) =>
        !salt.salt?.trim()
        || !positiveNumber(salt.strengthMg)
    );

    if (
      missingStrength
      || !item.salts?.length
      || !positiveNumber(dose.perTakeCount)
      || !positiveNumber(dose.timesPerDay)
      || dose.asNeeded
    ) {
      addUnresolved(
        item.id,
        'Cannot calculate a complete daily total from the available dose information.'
      );
    }

    if (skipAdultLimits) {
      addUnresolved(
        item.id,
        'Adult demo limit checks were skipped for this patient.'
      );
    } else if (drug) {
      const limits = drug.maxDailyMgBySalt || {};

      const missingLimit = (item.salts || []).some((salt) =>
        !Object.keys(limits).some(
          (name) =>
            name.trim().toLowerCase()
              === String(salt.salt).trim().toLowerCase()
        )
      );

      if (missingLimit) {
        addUnresolved(
          item.id,
          'No demo daily limit is available for one or more ingredients.'
        );
      }
    }
  }

  let overallSeverity = interactions.reduce(
    (highest, hit) =>
      Severity.indexOf(hit.severity) > Severity.indexOf(highest)
        ? hit.severity
        : highest,
    'none'
  );

  if (
    allergyHits.length
    || duplicates.some((entry) => entry.exceedsLimit)
  ) {
    overallSeverity = 'severe';
  }

  const needsReview = Boolean(
    unresolved.length
    || allergyHits.length
    || duplicates.length
    || ['moderate', 'severe'].includes(overallSeverity)
  );

  return {
    generatedAt: new Date().toISOString(),
    duplicates,
    interactions,
    allergyHits,
    schedule,
    unresolved,
    overallSeverity,
    needsReview
  };
}
