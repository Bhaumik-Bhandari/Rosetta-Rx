/**
 * @file client/src/engine/resolver.js - Matches a written brand or alias to the demo knowledge base.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This exact matcher ignores case and punctuation when comparing a line with the supplied demo names. Unknown names remain unresolved so a person can review them.
 * @dependsOn supplied knowledge-base rows
 * @usedBy client/src/engine/index.js
 * @contract docs/CONTRACTS.md#records
 * @status STUB v0 - owner C will deepen; keep exports
 */
function normalize(value) { return String(value ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

export function resolveItem(rawOrBrand, kb) {
  const key = normalize(rawOrBrand);
  if (!key) return null;
  const drug = (kb?.drugs || []).find((row) => [row.brand, ...(row.aliases || [])].some((name) => normalize(name) === key));
  return drug ? { drugId: drug.drugId, salts: drug.salts, confidence: 1 } : null;
}
