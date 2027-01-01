const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Suggestions are local and unverified until the person selects a product.
export function suggestBagProducts(text, drugs) {
  const words = new Set(normalize(text).split(' ').filter(Boolean));
  if (!words.size) return [];
  return drugs.map((drug) => {
    const names = [drug.brand, ...(drug.aliases || [])].map(normalize).filter(Boolean);
    const score = Math.max(0, ...names.map((name) => {
      if ((' ' + [...words].join(' ') + ' ').includes(' ' + name + ' ')) return 1;
      const parts = name.split(' ');
      return parts.filter((part) => words.has(part)).length / parts.length * 0.7;
    }));
    return { drug, score };
  }).filter((entry) => entry.score >= 0.7).sort((a, b) => b.score - a.score).slice(0, 5);
}

export function makeBagItem(name, drug, id = crypto.randomUUID()) {
  return { id, rawText: name, brandName: drug?.brand || name,
    ...(drug ? { resolvedDrugId: drug.drugId } : {}), salts: drug?.salts || [],
    readStatus: 'confirmed' };
}

export function sameBagProduct(first, second) {
  if (first.resolvedDrugId && second.resolvedDrugId) return first.resolvedDrugId === second.resolvedDrugId;
  return normalize(first.brandName) === normalize(second.brandName);
}

export function readerText(result) {
  if (!Array.isArray(result?.lines)) return '';
  return result.lines.slice(0, 30).filter((line) => typeof line?.text === 'string')
    .map((line) => line.text.slice(0, 300)).join(' ').trim();
}
