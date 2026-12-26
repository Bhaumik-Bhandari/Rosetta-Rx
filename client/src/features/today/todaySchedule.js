/**
 * @file client/src/features/today/todaySchedule.js - Formats saved schedules for Today.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This module maps saved schedule entries onto local calendar days. It joins local dose actions to those entries for the Today and weekly views.
 * @dependsOn SafetyReport.schedule and DoseLog
 * @usedBy TodayPage.jsx
 * @contract docs/CONTRACTS.md
 * @status real
 */
function calendarDay(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

function timeOnDay(day, time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) return null;
  const [hours, minutes] = time.split(':').map(Number);
  const date = new Date(day);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

function doseKey(prescriptionId, itemId, slot, scheduledFor) {
  return [prescriptionId, itemId, slot, new Date(scheduledFor).getTime()].join('|');
}

function startDay(record) {
  if (typeof record.prescribedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.prescribedOn)) {
    const [year, month, day] = record.prescribedOn.split('-').map(Number);
    return new Date(year, month - 1, day);
  }
  return new Date(record.createdAt);
}

export function doseStatus(entry, now) {
  if (entry.log?.status === 'taken') return 'Taken';
  if (entry.log?.status === 'skipped') return 'Skipped';
  const minutes = (entry.effectiveDue.getTime() - now.getTime()) / 60000;
  if (minutes < -60) return 'Missed';
  if (minutes <= 30) return 'Due soon';
  return 'Later';
}

export function buildTodayView(records, logs, now) {
  const logMap = new Map(logs.map((log) => [doseKey(log.prescriptionId, log.itemId, log.slot, log.scheduledFor), log]));
  const confirmed = records.filter((record) => record.status === 'confirmed' && Array.isArray(record.safety?.schedule));
  const latest = [...confirmed].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
  const entries = [];
  let scheduledCount = 0;
  let takenCount = 0;

  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(now);
    day.setDate(day.getDate() - offset);
    for (const record of confirmed) {
      const start = startDay(record);
      if (!Number.isFinite(start.getTime())) continue;
      const age = calendarDay(day) - calendarDay(start);
      if (age < 0) continue;
      for (const scheduled of record.safety.schedule) {
        const item = record.items?.find((candidate) => candidate.id === scheduled.itemId);
        const due = timeOnDay(day, scheduled.time);
        if (!item || !due) continue;
        const duration = item.dose?.durationDays;
        if (Number.isInteger(duration) && duration > 0 && age >= duration) continue;
        const log = logMap.get(doseKey(record.id, item.id, scheduled.slot, due));
        scheduledCount += 1;
        if (log?.status === 'taken') takenCount += 1;
        if (offset === 0) {
          const reminder = log?.status === 'pending' && log.remindAt ? new Date(log.remindAt) : null;
          const effectiveDue = reminder && Number.isFinite(reminder.getTime()) ? reminder : due;
          entries.push({ prescription: record, item, scheduled, due, effectiveDue, log });
        }
      }
    }
  }
  entries.sort((a, b) => a.due - b.due);
  const open = entries.filter((entry) => !['taken', 'skipped'].includes(entry.log?.status));
  const byEffectiveTime = [...open].sort((a, b) => a.effectiveDue - b.effectiveDue);
  const next = byEffectiveTime.find((entry) => doseStatus(entry, now) === 'Due soon')
    || byEffectiveTime.find((entry) => entry.effectiveDue >= now);
  const reminders = open.filter((entry) => entry.log?.status === 'pending' && entry.log.remindAt && entry.effectiveDue <= now);
  return { entries, next, reminders, attention: latest?.safety?.needsReview ? latest : null, scheduledCount, takenCount };
}
