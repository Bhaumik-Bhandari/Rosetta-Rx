/** @file client/src/engine/index.js - Exports the demo browser engine functions. @explain Screens import these stable names to keep later engine changes local. All functions run in the browser without a network connection. @dependsOn engine modules @usedBy prescription and safety screens @contract task brief section 9.2 */
export { resolveItem } from './resolver.js';
export { parseFrequency } from './doseParser.js';
export { findDuplicates } from './duplicates.js';
export { runChecks } from './runChecks.js';
export { findInteractions, findAllergyHits } from './interactions.js';
export { buildSchedule } from './scheduler.js';
export { buildSafetyReport } from './safetyReport.js';
