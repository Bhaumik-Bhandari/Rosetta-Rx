/**
 * @file client/src/features/timeline/doseHistory.js - Groups local dose actions by day.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain History uses the scheduled day and saved prescription names. The date window follows local calendar days.
 * @dependsOn DoseLog and Prescription
 * @usedBy DoseHistoryPage.jsx
 * @contract local DoseLog and Prescription
 * @status real
 */
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function groupDoseHistory(logs, records, now, days) {
  const end = startOfDay(now);
  end.setDate(end.getDate() + 1);
  const start = startOfDay(now);
  start.setDate(start.getDate() - days + 1);
  const items = new Map();
  for (const record of records) {
    for (const item of record.items || []) items.set(record.id + ':' + item.id, item);
  }
  const groups = new Map();
  const entries = logs.map((log) => ({ log, date: new Date(log.scheduledFor) }))
    .filter(({ log, date }) => ['taken', 'skipped', 'pending'].includes(log.status) && date >= start && date < end)
    .sort((a, b) => b.date - a.date);
  for (const { log, date } of entries) {
    const day = startOfDay(date).getTime();
    if (!groups.has(day)) groups.set(day, { day, entries: [] });
    const item = items.get(log.prescriptionId + ':' + log.itemId);
    groups.get(day).entries.push({ log, date, name: item?.brandName || item?.rawText || '' });
  }
  return [...groups.values()];
}
