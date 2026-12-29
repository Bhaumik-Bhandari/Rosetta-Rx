/**
 * @file client/src/sync/priority.js - Assigns the priority for prescription changes.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Severe prescription findings must sync first, even when the record includes an image. Other image-backed prescriptions use bulk priority; manual prescriptions use normal priority.
 * @dependsOn Change priority contract
 * @usedBy manual entry and scan review
 * @contract Change.priority in docs/CONTRACTS.md
 * @status real
 */
export function prescriptionPriority(record) {
  if (record?.safety?.overallSeverity === 'severe') return 'urgent';
  if (record?.imageRef) return 'bulk';
  return 'normal';
}
