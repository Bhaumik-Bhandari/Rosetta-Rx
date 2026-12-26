/**
 * @file client/src/features/today/__tests__/todaySchedule.test.js - Checks the Today display.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain These cases use fictional schedule entries and local dose actions. They cover date boundaries, duration and reminders.
 * @dependsOn todaySchedule.js, Vitest
 * @usedBy npm test
 * @contract SafetyReport.schedule and DoseLog
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { buildTodayView, doseStatus } from '../todaySchedule.js';

const date = (day, hour = 8, minute = 0) => new Date(2026, 11, day, hour, minute);
const record = (createdAt, durationDays) => ({
  id: 'rx', status: 'confirmed', createdAt: createdAt.toISOString(),
  items: [{ id: 'item', brandName: 'Demo item', dose: { durationDays } }],
  safety: { needsReview: true, schedule: [{ itemId: 'item', slot: 'morning', time: '08:00' }] },
});

describe('Today schedule presentation', () => {
  it('counts only recorded schedule days and matching taken logs in the last seven days', () => {
    const log = { prescriptionId: 'rx', itemId: 'item', slot: 'morning', scheduledFor: date(22).toISOString(), status: 'taken' };
    const view = buildTodayView([record(date(21), 2)], [log], date(23, 10));
    expect(view.scheduledCount).toBe(2);
    expect(view.takenCount).toBe(1);
    expect(view.entries).toHaveLength(0);
  });

  it('shows the next dose and a due reminder using saved local actions', () => {
    const log = { prescriptionId: 'rx', itemId: 'item', slot: 'morning', scheduledFor: date(23).toISOString(), status: 'pending', remindAt: date(23, 9).toISOString() };
    const view = buildTodayView([record(date(23), 3)], [log], date(23, 9, 5));
    expect(view.next.item.id).toBe('item');
    expect(view.reminders).toHaveLength(1);
    expect(doseStatus(view.next, date(23, 9, 5))).toBe('Due soon');
    expect(view.attention.id).toBe('rx');
  });

  it('keeps missed doses in the list and suppresses an old attention flag', () => {
    const old = record(date(21), 5);
    const latest = { ...record(date(23), 2), id: 'new', safety: { ...old.safety, needsReview: false } };
    const view = buildTodayView([old, latest], [], date(23, 12));
    expect(view.next).toBeUndefined();
    expect(doseStatus(view.entries[0], date(23, 12))).toBe('Missed');
    expect(view.attention).toBeNull();
  });
});
