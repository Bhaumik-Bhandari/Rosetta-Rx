/**
 * @file client/src/features/reminders/browserReminders.js - Delivers optional open-app reminders.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain A device-local preference enables browser notifications while the app is open. A saved marker prevents repeated notifications for the same scheduled dose.
 * @dependsOn Dexie and the browser Notification API
 * @usedBy SettingsPage.jsx and TodayPage.jsx
 * @contract DoseLog
 * @status real
 */
import { db } from '../../db/db.js';

export async function getReminderPreference() {
  return Boolean((await db.meta.get('browserReminders'))?.value);
}

export function setReminderPreference(value) {
  return db.meta.put({ key: 'browserReminders', value });
}

export function dueReminderEntries(entries, now) {
  return entries.filter((entry) => {
    if (['taken', 'skipped'].includes(entry.log?.status)) return false;
    const elapsed = now.getTime() - entry.effectiveDue.getTime();
    return elapsed >= 0 && elapsed < 60000;
  });
}

export function inAppReminderEntries(entries, now) {
  return entries.filter((entry) => {
    if (['taken', 'skipped'].includes(entry.log?.status)) return false;
    const elapsed = now.getTime() - entry.effectiveDue.getTime();
    const snoozed = entry.log?.status === 'pending' && Boolean(entry.log.remindAt);
    return elapsed >= 0 && (elapsed < 60000 || snoozed);
  });
}

export async function notifyDueEntries(entries, now, title) {
  if (!('Notification' in window) || window.Notification.permission !== 'granted' || !(await getReminderPreference())) return;
  for (const entry of dueReminderEntries(entries, now)) {
    const key = ['doseNotification', entry.prescription.id, entry.item.id, entry.scheduled.slot, entry.effectiveDue.toISOString()].join(':');
    if (await db.meta.get(key)) continue;
    const options = { body: entry.item.brandName || entry.item.rawText, tag: key };
    try {
      const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      if (registration?.active && registration.showNotification) await registration.showNotification(title, options);
      else new window.Notification(title, options);
      await db.meta.put({ key, value: true });
    } catch { /* The in-app schedule remains available if the device rejects notifications. */ }
  }
}
