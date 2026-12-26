/**
 * @file client/src/engine/doseParser.js - Parses the brief's simple frequency notation.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain The parser recognizes only the listed patterns and returns null for unknown input. The caller can then mark the line unresolved for human review.
 * @dependsOn shared/constants/enums.js
 * @usedBy client/src/engine/index.js
 * @contract task brief section 9.2
 * @status STUB v0 - owner C will deepen; keep exports
 */
import { PATTERN_ORDER, Slot } from '../../../shared/constants/enums.js';

const frequencies = { OD: ['morning'], BD: ['morning', 'night'], BID: ['morning', 'night'], TDS: PATTERN_ORDER, TID: PATTERN_ORDER, QID: Slot, HS: ['night'], SOS: [], PRN: [] };

export function parseFrequency(text) {
  if (typeof text !== 'string') return null;
  const input = text.trim().toUpperCase();
  const duration = input.match(/\bX\s*(\d+)\s*DAYS?\b/);
  const pattern = input.replace(/\bX\s*\d+\s*DAYS?\b/, '').trim();
  const code = pattern.match(/\b(OD|BD|BID|TDS|TID|QID|HS|SOS|PRN)\b/);
  const parts = pattern.match(/\b(\d+(?:-\d+){2,3})\b/);
  let slots;
  let perTakeCount = 1;
  let timesPerDay;
  let asNeeded = false;
  if (parts) {
    const counts = parts[1].split('-').map(Number);
    const order = counts.length === 4 ? Slot : PATTERN_ORDER;
    const nonzero = counts.filter((count) => count > 0);
    if (!nonzero.length || nonzero.some((count) => count !== nonzero[0])) return null;
    perTakeCount = nonzero[0];
    slots = order.filter((_, index) => counts[index] > 0);
    timesPerDay = slots.length;
  } else if (code) {
    slots = [...frequencies[code[1]]];
    asNeeded = ['SOS', 'PRN'].includes(code[1]);
    timesPerDay = slots.length;
  } else return null;
  return { timesPerDay, perTakeCount, slots, asNeeded, durationDays: duration ? Number(duration[1]) : null };
}
