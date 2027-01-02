/**
 * @file client/src/features/safety/medicineCards.js - Presents saved findings and schedule rows.
 * @explain This module turns existing report fields into display cards. It preserves the report's findings and does not calculate medical limits or interactions.
 * @dependsOn messages.js and shared slot names
 * @usedBy MedicineReport.jsx
 * @contract SafetyReport and Prescription
 * @status real
 */
import { Slot } from '../../../../shared/constants/enums.js';
import { message } from './messages.js';
import i18n from '../../i18n/index.js';
import { UNREVIEWED_DATA_REASON } from '../../engine/safetyReport.js';

function cardLevel(severity, spacing = false) {
  if (severity === 'severe') return 'soon';
  if (severity === 'moderate') return spacing ? 'space' : 'ask';
  return 'good';
}

export function medicineCards(records) {
  return records.flatMap((record) => {
    const report = record.safety;
    if (!report) return [];
    const itemName = (id) => record.items?.find((item) => item.id === id)?.rawText || '';
    const result = [];
    for (const [index, hit] of (report.duplicates || []).entries()) {
      const text = hit.limitMg !== undefined && hit.exceedsLimit ? message(hit.incomplete ? 'limitAtLeast' : 'limit', { salt: hit.salt, totalMg: hit.totalDailyMg, limitMg: hit.limitMg }) : message('repeated', { salt: hit.salt });
      const detail = hit.limitMg !== undefined && hit.exceedsLimit
        ? `${hit.salt}: ${hit.incomplete ? 'at least ' : ''}${hit.totalDailyMg} mg/day compared with demo limit ${hit.limitMg} mg/day.`
        : `More than one item shares ${hit.salt}.`;
      result.push({
        id: record.id + '-duplicate-' + index,
        level: hit.exceedsLimit ? 'soon' : 'good',
        text,
        why: { kind: 'duplicate', detail, source: hit.source || 'Demo salt total rule (unverified)' },
      });
    }
    for (const [index, hit] of (report.interactions || []).entries()) {
      if (hit.severity === 'none') continue;
      const spacing = hit.severity === 'moderate' && Boolean(hit.spacingHours);
      const mechanism = hit.mechanism ? String(hit.mechanism).trim().replace(/([^.!?।])$/, '$1.') : '';
      const text = spacing ? message('spacing', { a: hit.a, b: hit.b, hours: hit.spacingHours }) : message('interaction', { ...hit, mechanism });
      const detail = spacing
        ? `${hit.a} + ${hit.b} (${hit.severity}) — suggested spacing ${hit.spacingHours} hours.`
        : `${hit.a} + ${hit.b} (${hit.severity})${hit.mechanism ? `: ${hit.mechanism}` : ''}`;
      result.push({
        id: record.id + '-interaction-' + index,
        level: cardLevel(hit.severity, spacing),
        text,
        why: { kind: 'interaction', detail, source: hit.source || 'Demo interaction table (unverified)' },
      });
    }
    for (const [index, hit] of (report.allergyHits || []).entries()) {
      result.push({
        id: record.id + '-allergy-' + index,
        level: 'soon',
        text: message('allergy', hit),
        why: { kind: 'allergy', detail: `Recorded allergy ${hit.allergen} matched a medicine ingredient.`, source: hit.source || 'Patient allergy record & demo ingredient map' },
      });
    }
    for (const [index, hit] of (report.unresolved || []).entries()) {
      const rawText = itemName(hit.itemId);
      const key = hit.reason?.includes('spacing') ? 'scheduleReview' : 'unresolved';
      const unreviewed = hit.reason === UNREVIEWED_DATA_REASON;
      const reviewLabel = i18n.t('bagCheck.note_unreviewedData');
      result.push({
        id: record.id + '-unresolved-' + index,
        level: 'ask',
        text: unreviewed ? reviewLabel : rawText ? message(key, { rawText }) : message('unknownLine'),
        why: { kind: 'unresolved', detail: unreviewed ? reviewLabel : hit.reason || 'Line was not matched in the demo drug list.', source: 'Local parser / demo drug list' },
      });
    }
    return result;
  });
}

export function medicineSchedule(records, drugs) {
  const drugMap = new Map(drugs.map((drug) => [drug.drugId, drug]));
  const groups = Object.fromEntries(Slot.map((slot) => [slot, []]));
  for (const record of records) {
    for (const [index, entry] of (record.safety?.schedule || []).entries()) {
      const item = record.items?.find((candidate) => candidate.id === entry.itemId);
      if (!item || !groups[entry.slot]) continue;
      const count = item.dose?.perTakeCount;
      groups[entry.slot].push({
        id: record.id + '-' + entry.itemId + '-' + index,
        time: entry.time,
        name: item.brandName || item.rawText,
        amount: Number.isFinite(count) ? message('amount', { count }) : message('amountUnknown'),
        demo: drugMap.get(item.resolvedDrugId)?.verified !== true,
      });
    }
  }
  for (const rows of Object.values(groups)) rows.sort((a, b) => a.time.localeCompare(b.time));
  return groups;
}
