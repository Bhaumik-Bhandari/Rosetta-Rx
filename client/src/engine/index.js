/** @file client/src/engine/index.js - Exports the demo browser engine functions. @owner A @author A (written with ChatGPT during the foundation task) @explain Screens import these stable names to keep later engine changes local. All functions run in the browser without a network connection. @dependsOn engine modules @usedBy prescription and safety screens @contract task brief section 9.2 @status STUB v0 - owner C will deepen; keep exports */
export { resolveItem } from './resolver.js';
export { parseFrequency } from './doseParser.js';
export { findDuplicates } from './duplicates.js';
export { findInteractions, findAllergyHits } from './interactions.js';
export { buildSchedule } from './scheduler.js';
export { buildSafetyReport } from './safetyReport.js';
