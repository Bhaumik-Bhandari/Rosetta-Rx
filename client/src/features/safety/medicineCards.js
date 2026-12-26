/**
 * @file client/src/features/safety/medicineCards.js - Presents saved findings and schedule rows.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This module turns existing report fields into display cards. It preserves the report's findings and does not calculate medical limits or interactions.
 * @dependsOn messages.js and shared slot names
 * @usedBy MedicineReport.jsx
 * @contract SafetyReport and Prescription
 * @status real
 */
import { Slot } from '../../../../shared/constants/enums.js';
import { message } from './messages.js';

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
      const text = hit.limitMg !== undefined && hit.exceedsLimit ? message('limit', { salt: hit.salt, totalMg: hit.totalDailyMg, limitMg: hit.limitMg }) : message('repeated', { salt: hit.salt });
      result.push({ id: record.id + '-duplicate-' + index, level: hit.exceedsLimit ? 'soon' : 'good', text });
    }
    for (const [index, hit] of (report.interactions || []).entries()) {
      if (hit.severity === 'none') continue;
      const spacing = hit.severity === 'moderate' && Boolean(hit.spacingHours);
      const text = spacing ? message('spacing', { a: hit.a, b: hit.b, hours: hit.spacingHours }) : message('interaction', hit);
      result.push({ id: record.id + '-interaction-' + index, level: cardLevel(hit.severity, spacing), text });
    }
    for (const [index, hit] of (report.allergyHits || []).entries()) {
      result.push({ id: record.id + '-allergy-' + index, level: 'soon', text: message('allergy', hit) });
    }
    for (const [index, hit] of (report.unresolved || []).entries()) {
      const rawText = itemName(hit.itemId);
      const key = hit.reason?.includes('spacing') ? 'scheduleReview' : 'unresolved';
      result.push({ id: record.id + '-unresolved-' + index, level: 'ask', text: rawText ? message(key, { rawText }) : message('unknownLine') });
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
