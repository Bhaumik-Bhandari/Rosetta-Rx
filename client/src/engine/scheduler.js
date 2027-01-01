/** Preserve recorded demo slots. Flag spacing conflicts for review. */
import { Slot, SLOT_TIMES } from '../../../shared/constants/enums.js';

const defaults = { 1: ['morning'], 2: ['morning', 'night'], 3: ['morning', 'afternoon', 'night'], 4: Slot };
const hour = (slot) => {
  const [h, m] = SLOT_TIMES[slot].split(':').map(Number);
  return h + m / 60;
};
const gap = (a, b) => {
  const delta = Math.abs(hour(a) - hour(b));
  return Math.min(delta, 24 - delta);
};

export function buildSchedule(items, interactions) {
  const schedule = [], unresolved = [];
  for (const item of items || []) {
    if (item.status === 'stopped' || item.dose?.asNeeded) continue;
    const count = item.dose?.timesPerDay;
    const slots = item.dose?.pattern?.length ? item.dose.pattern : defaults[count];
    if (!Number.isInteger(count) || count < 1 || count > 4 || !slots ||
        slots.length !== count || new Set(slots).size !== count ||
        !slots.every((slot) => Slot.includes(slot))) {
      unresolved.push({ itemId: item.id, reason: 'Frequency could not be mapped to demo slots.' });
      continue;
    }
    for (const slot of slots) schedule.push({ itemId: item.id, slot, time: SLOT_TIMES[slot] });
  }
  const blocked = new Set();
  for (const hit of interactions || []) {
    if (!Number.isFinite(hit.spacingHours) || hit.spacingHours <= 0) continue;
    const [a, b] = hit.itemIds;
    const first = schedule.filter((row) => row.itemId === a);
    const second = schedule.filter((row) => row.itemId === b);
    if (first.some((x) => second.some((y) => gap(x.slot, y.slot) < hit.spacingHours))) {
      blocked.add(a);
      blocked.add(b);
    }
  }
  for (const itemId of blocked) {
    unresolved.push({ itemId, reason: 'Cannot satisfy spacing; needs doctor or pharmacist review.' });
  }
  return { schedule: schedule.filter((row) => !blocked.has(row.itemId)), unresolved };
}
