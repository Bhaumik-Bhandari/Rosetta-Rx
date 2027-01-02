export function estimateRefill(item, quantity, recordedAt) {
  const dose = item?.dose;
  const units = Number(quantity);
  const date = new Date(recordedAt);
  if (item?.status !== 'active' || item.readStatus !== 'confirmed' || dose?.asNeeded ||
      !Number.isFinite(units) || units < 0 || quantity == null || String(quantity).trim() === '' || !recordedAt ||
      !Number.isFinite(dose?.perTakeCount) || dose.perTakeCount <= 0 ||
      !Number.isInteger(dose?.timesPerDay) || dose.timesPerDay < 1 || dose.timesPerDay > 4 ||
      !Number.isFinite(date.getTime())) return null;
  const days = Math.floor(units / (dose.perTakeCount * dose.timesPerDay));
  const runOut = new Date(date);
  runOut.setDate(runOut.getDate() + days);
  if (!Number.isFinite(runOut.getTime())) return null;
  return { days, date: runOut.toISOString() };
}
