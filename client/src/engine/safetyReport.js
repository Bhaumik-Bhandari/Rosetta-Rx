/**
 * @file client/src/engine/safetyReport.js - Composes the demo checks into a report.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This function combines the supplied illustrative checks for all active items. Missing data is surfaced for human review and the result is decision support only.
 * @dependsOn duplicates.js, interactions.js, scheduler.js, shared enums
 * @usedBy engine/index.js and safety screens
 * @contract safetyReport schema
 * @status STUB v0 - owner C will deepen; keep exports
 */
import { Severity } from '../../../shared/constants/enums.js';
import { findDuplicates } from './duplicates.js';
import { findInteractions, findAllergyHits } from './interactions.js';
import { buildSchedule } from './scheduler.js';

export function buildSafetyReport(prescriptions, patient, kb) {
  const items = (Array.isArray(prescriptions) ? prescriptions : []).flatMap((record) => Array.isArray(record?.items) ? record.items : []);
  const duplicates = findDuplicates(items, patient, kb);
  const interactions = findInteractions(items, kb);
  const allergyHits = findAllergyHits(items, patient);
  const { schedule, unresolved } = buildSchedule(items, interactions);
  for (const item of items) {
    if (!item.resolvedDrugId || !item.salts?.length || item.readStatus !== 'confirmed') {
      unresolved.push({ itemId: item.id, reason: 'Item needs human confirmation or a demo knowledge-base match.' });
    }
  }
  let overallSeverity = interactions.reduce((highest, hit) => Severity.indexOf(hit.severity) > Severity.indexOf(highest) ? hit.severity : highest, 'none');
  if (allergyHits.length || duplicates.some((entry) => entry.exceedsLimit)) overallSeverity = 'severe';
  const needsReview = Boolean(unresolved.length || allergyHits.length || duplicates.some((entry) => entry.exceedsLimit) || ['moderate', 'severe'].includes(overallSeverity));
  return { generatedAt: new Date().toISOString(), duplicates, interactions, allergyHits, schedule, unresolved, overallSeverity, needsReview };
}
