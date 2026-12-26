/**
 * @file client/src/engine/scheduler.js - Assigns demo items to the four named slots.
 * @owner A
 * @author A (written with ChatGPT during the foundation task)
 * @explain This prototype maps the supplied frequency fields to fixed display slots. When a demo interaction specifies spacing, it tries another slot and reports unresolved cases for human review.
 * @dependsOn shared/constants/enums.js
 * @usedBy safetyReport.js
 * @contract safetyReport schema
 * @status STUB v0 - owner C will deepen; keep exports
 */
import { Slot, SLOT_TIMES } from '../../../shared/constants/enums.js';

const defaults = { 1: ['morning'], 2: ['morning', 'night'], 3: ['morning', 'afternoon', 'night'], 4: Slot };
const hour = (slot) => Number(SLOT_TIMES[slot]?.slice(0, 2));
const gap = (a, b) => Math.min(Math.abs(hour(a) - hour(b)), 24 - Math.abs(hour(a) - hour(b)));

export function buildSchedule(items, interactions) {
  const schedule = [];
  const unresolved = [];
  for (const item of items || []) {
    const slots = item.dose?.pattern?.length ? item.dose.pattern : defaults[item.dose?.timesPerDay];
    if (!slots || !slots.every((slot) => Slot.includes(slot))) {
      unresolved.push({ itemId: item.id, reason: 'Frequency could not be mapped to demo slots.' });
      continue;
    }
    const constraints = (interactions || []).filter((hit) => hit.spacingHours && hit.itemIds[1] === item.id);
    for (const slot of slots) {
      const fits = (candidate) => constraints.every((hit) => schedule.filter((entry) => entry.itemId === hit.itemIds[0]).every((entry) => gap(candidate, entry.slot) >= hit.spacingHours));
      const selected = [slot, ...Slot.filter((candidate) => candidate !== slot).sort((a, b) => gap(a, slot) - gap(b, slot))].find(fits);
      if (!selected) unresolved.push({ itemId: item.id, reason: 'cannot satisfy spacing; needs doctor or pharmacist review' });
      const finalSlot = selected || slot;
      schedule.push({ itemId: item.id, slot: finalSlot, time: SLOT_TIMES[finalSlot] });
    }
  }
  return { schedule, unresolved };
}
