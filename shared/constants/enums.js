/**
 * @file    shared/constants/enums.js - Shared enum values and schedule defaults.
 * @owner   A
 * @author  A (written with ChatGPT during the foundation task)
 * @explain This module exports the exact values used by the schemas and UI. Keeping them here prevents client and server code from inventing slightly different spellings. Four-part frequency patterns add evening before night.
 * @dependsOn none
 * @usedBy    shared schemas, client engine, server routes
 * @contract  docs/CONTRACTS.md#enums
 * @status    real
 */
export const Role = Object.freeze(['patient', 'worker', 'doctor', 'supervisor']);
export const Severity = Object.freeze(['none', 'minor', 'moderate', 'severe']);
export const Slot = Object.freeze(['morning', 'afternoon', 'evening', 'night']);
export const Priority = Object.freeze(['urgent', 'normal', 'bulk']);
export const ApptStatus = Object.freeze(['requested', 'confirmed', 'completed', 'cancelled']);
export const ReadStatus = Object.freeze(['pending', 'confirmed']);

export const SLOT_TIMES = Object.freeze({
  morning: '08:00',
  afternoon: '14:00',
  evening: '18:00',
  night: '21:00',
});

// Three-part patterns map to morning, afternoon, night; four-part patterns include evening.
export const PATTERN_ORDER = Object.freeze(['morning', 'afternoon', 'night']);
