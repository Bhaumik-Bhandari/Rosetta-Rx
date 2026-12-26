/**
 * @file client/src/features/reminders/__tests__/browserReminders.test.js - Checks reminder timing.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Only recently due, unrecorded doses are eligible for browser reminders. Snoozed doses use their effective due time.
 * @dependsOn browserReminders.js and Vitest
 * @usedBy client test command
 * @contract DoseLog
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { dueReminderEntries, inAppReminderEntries } from '../browserReminders.js';

describe('browser reminder timing', () => {
  it('excludes recorded, future and old doses', () => {
    const now = new Date('2026-12-23T10:00:30Z');
    const entries = [
      { effectiveDue: new Date('2026-12-23T10:00:00Z') },
      { effectiveDue: new Date('2026-12-23T10:00:00Z'), log: { status: 'taken' } },
      { effectiveDue: new Date('2026-12-23T10:00:00Z'), log: { status: 'skipped' } },
      { effectiveDue: new Date('2026-12-23T09:59:00Z') },
      { effectiveDue: new Date('2026-12-23T10:01:00Z') },
    ];
    expect(dueReminderEntries(entries, now)).toEqual([entries[0]]);
  });
});

it('keeps a snoozed reminder visible after its due time until recorded', () => {
  const now = new Date('2026-12-23T10:05:00Z');
  const due = new Date('2026-12-23T10:00:00Z');
  const entries = [
    { effectiveDue: due, log: { status: 'pending', remindAt: due.toISOString() } },
    { effectiveDue: due, log: { status: 'taken' } },
    { effectiveDue: due },
    { effectiveDue: new Date('2026-12-23T10:10:00Z'), log: { status: 'pending', remindAt: 'later' } },
  ];
  expect(inAppReminderEntries(entries, now)).toEqual([entries[0]]);
});