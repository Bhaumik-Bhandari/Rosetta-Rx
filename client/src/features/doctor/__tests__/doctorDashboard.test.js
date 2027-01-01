/**
 * @file client/src/features/doctor/__tests__/doctorDashboard.test.js - Unit tests for doctor dashboard helpers.
 * @owner A (interim; nextOwner B)
 * @explain Checks appointment ordering, valid status transitions, patient indexing, and unread notification counts.
 * @dependsOn doctorDashboard.js
 * @usedBy client tests
 * @contract Appointment, Notification
 * @status real
 */
import { describe, expect, it } from 'vitest';
import { indexPatients, nextAppointmentStatuses, sortAppointments, statusLabel, unreadNotificationCount } from '../doctorDashboard.js';

describe('doctor dashboard helpers', () => {
  it('sorts requested appointments ahead of confirmed, completed, and cancelled', () => {
    const rows = [
      { id: '1', status: 'cancelled', slotStart: '2026-12-29T08:00:00Z' },
      { id: '2', status: 'confirmed', slotStart: '2026-12-29T09:00:00Z' },
      { id: '3', status: 'requested', slotStart: '2026-12-30T08:00:00Z' },
      { id: '4', status: 'requested', slotStart: '2026-12-29T08:00:00Z' },
    ];
    expect(sortAppointments(rows).map((row) => row.id)).toEqual(['4', '3', '2', '1']);
  });

  it('returns only valid status transitions and labels', () => {
    expect(nextAppointmentStatuses('requested')).toEqual(['confirmed', 'cancelled']);
    expect(nextAppointmentStatuses('confirmed')).toEqual(['completed', 'cancelled']);
    expect(nextAppointmentStatuses('completed')).toEqual([]);
    expect(nextAppointmentStatuses('cancelled')).toEqual([]);
    expect(statusLabel('requested')).toBe('Requested');
    expect(statusLabel('confirmed')).toBe('Confirmed');
  });

  it('indexes patients by id and counts unread notices', () => {
    const map = indexPatients([{ id: 'p1', name: 'Demo Patient One' }, { id: 'p2', name: 'Demo Patient Two' }]);
    expect(map.p1.name).toBe('Demo Patient One');
    expect(unreadNotificationCount([{ id: 'n1' }, { id: 'n2', readAt: '2026-12-28T10:00:00Z' }, { id: 'n3' }])).toBe(2);
  });
});
