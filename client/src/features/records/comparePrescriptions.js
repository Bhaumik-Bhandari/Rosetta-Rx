/**
 * @file client/src/features/records/comparePrescriptions.js - Compares saved prescription lines.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Lines are paired by their resolved demo drug or written text. The comparison reports additions, removals and changes without altering either record.
 * @dependsOn PrescriptionItem
 * @usedBy RecordsPage.jsx
 * @contract docs/CONTRACTS.md
 * @status real
 */
function identity(item) {
  return item.resolvedDrugId || item.rawText;
}

function content(item) {
  return JSON.stringify([item.rawText, item.brandName, item.dose, item.instructions]);
}

export function comparePrescriptions(previous, current) {
  const remaining = [...(previous?.items || [])];
  const added = [];
  const changed = [];
  for (const item of current?.items || []) {
    const index = remaining.findIndex((candidate) => identity(candidate) === identity(item));
    if (index < 0) { added.push(item); continue; }
    const [old] = remaining.splice(index, 1);
    if (content(old) !== content(item)) changed.push({ before: old, after: item });
  }
  return { added, removed: remaining, changed };
}
