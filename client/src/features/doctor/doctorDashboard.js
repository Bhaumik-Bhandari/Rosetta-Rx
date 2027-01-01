/**
 * @file client/src/features/doctor/doctorDashboard.js - Pure helpers for the demo Doctor dashboard.
 * @owner A (interim; nextOwner B)
 * @explain Groups appointments, maps patient details, and determines valid status transitions for the doctor inbox.
 * @dependsOn none
 * @usedBy DoctorDashboardPage.jsx, doctorDashboard.test.js
 * @contract Appointment, Patient, Notification in docs/CONTRACTS.md
 * @status real
 */
const STATUS_ORDER = { requested: 0, confirmed: 1, completed: 2, cancelled: 3 };

export function indexPatients(patients = []) {
  return Object.fromEntries(patients.filter((item) => item?.id).map((item) => [item.id, item]));
}

export function sortAppointments(appointments = []) {
  return [...appointments].sort((a, b) => {
    const rankDiff = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    return String(a.slotStart || '').localeCompare(String(b.slotStart || ''));
  });
}

export function nextAppointmentStatuses(currentStatus) {
  if (currentStatus === 'requested') return ['confirmed', 'cancelled'];
  if (currentStatus === 'confirmed') return ['completed', 'cancelled'];
  return [];
}

export function unreadNotificationCount(notifications = []) {
  return notifications.filter((item) => !item.readAt).length;
}

export function statusLabel(status) {
  if (status === 'requested') return 'Requested';
  if (status === 'confirmed') return 'Confirmed';
  if (status === 'completed') return 'Completed';
  if (status === 'cancelled') return 'Cancelled';
  return 'Unknown';
}
