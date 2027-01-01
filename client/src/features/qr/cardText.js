/**
 * @file client/src/features/qr/cardText.js - Formats a local demo card.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The card uses confirmed saved lines. The patient name is included only when selected.
 * @dependsOn confirmed prescription data
 * @usedBy QrCardPage.jsx
 * @contract Prescription
 * @status real
 */
export function buildCardText(record, patientName, includeName, labels, printedDate = '') {
  if (!record || record.status !== 'confirmed') return '';
  const lines = (record.items || []).map((item) => (item.rawText || item.brandName || '').trim()).filter(Boolean);
  if (!lines.length) return '';
  return [
    labels.title,
    ...(printedDate && labels.printed ? [labels.printed + ': ' + printedDate] : []),
    ...(includeName ? [labels.patient + ': ' + patientName] : []),
    labels.lines,
    ...lines,
  ].join('\n');
}

export function cardFits(text) {
  return Boolean(text) && new globalThis.TextEncoder().encode(text).length <= 1200;
}
