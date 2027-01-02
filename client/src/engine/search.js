/** @file client/src/engine/search.js - Lists medicines matching a brand, alias or ingredient. It never selects one. */
const normalize = (value) => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '');

export function searchDrugs(query, drugs, limit = 25) {
  const key = normalize(query);
  if (!key) return [];
  const rank = (drug) => {
    const names = [drug.brand, ...(drug.aliases || [])].map(normalize);
    const salts = (drug.salts || []).map((s) => normalize(s.salt));
    if (names.includes(key)) return 0;
    if (names.some((name) => name.startsWith(key))) return 1;
    return [...names, ...salts].some((name) => name.includes(key)) ? 2 : -1;
  };
  return drugs.map((drug) => [rank(drug), drug]).filter(([score]) => score >= 0)
    .sort((a, b) => a[0] - b[0] || a[1].brand.localeCompare(b[1].brand))
    .slice(0, limit).map(([, drug]) => drug);
}
