/**
 * @file client/src/engine/duplicates.js - Summarizes repeated demo ingredients and totals.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This function multiplies the supplied strength and dose fields for each active item. It compares totals only with the illustrative limits in the supplied knowledge base.
 * @dependsOn supplied items and knowledge-base rows
 * @usedBy client/src/engine/safetyReport.js
 * @contract shared/schemas/safetyReport.schema.json
 * @status STUB v0 - owner C will deepen; keep exports
 */
export function findDuplicates(items, _patient, kb) {
  const totals = new Map();
  for (const item of items || []) {
    const drug = (kb?.drugs || []).find((row) => row.drugId === item.resolvedDrugId);
    for (const salt of item.salts || []) {
      const key = String(salt.salt || '').toLowerCase();
      if (!key) continue;
      const entry = totals.get(key) || { salt: key, totalDailyMg: 0, items: [] };
      const amount = Number(salt.strengthMg) * Number(item.dose?.perTakeCount) * Number(item.dose?.timesPerDay);
      if (Number.isFinite(amount) && amount >= 0) entry.totalDailyMg += amount;
      if (!entry.items.includes(item.id)) entry.items.push(item.id);
      const limit = drug?.maxDailyMgBySalt?.[key];
      if (Number.isFinite(limit)) entry.limitMg = entry.limitMg === undefined ? limit : Math.min(entry.limitMg, limit);
      totals.set(key, entry);
    }
  }
  return [...totals.values()].map((entry) => ({ ...entry, exceedsLimit: entry.limitMg !== undefined && entry.totalDailyMg > entry.limitMg }))
    .filter((entry) => entry.items.length > 1 || entry.exceedsLimit);
}
