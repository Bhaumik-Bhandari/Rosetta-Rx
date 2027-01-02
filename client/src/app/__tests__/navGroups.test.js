import { describe, expect, it } from 'vitest';
import { getActiveGroup, getInitials, isNavItemActive, PATIENT_NAV_GROUPS } from '../navGroups.js';

describe('navGroups', () => {
  it('groups Today, My medicines, and Bag check under Health', () => {
    const health = PATIENT_NAV_GROUPS.find((group) => group.id === 'health');
    expect(health?.tabs.map((tab) => tab.to)).toEqual(['/today', '/medicines', '/bag-check']);
    expect(getActiveGroup('/today')?.id).toBe('health');
    expect(getActiveGroup('/medicines')?.id).toBe('health');
    expect(getActiveGroup('/bag-check')?.id).toBe('health');
  });

  it('keeps top-level patient navigation compact without Family or Settings', () => {
    const ids = PATIENT_NAV_GROUPS.map((group) => group.id);
    expect(ids).toEqual(['health', 'scan', 'records', 'visits']);
    const allTargets = PATIENT_NAV_GROUPS.flatMap((group) => [group.to, ...group.tabs.map((t) => t.to)]);
    expect(allTargets).not.toContain('/family');
    expect(allTargets).not.toContain('/settings');
  });

  it('highlights the right group across nested routes', () => {
    const scan = PATIENT_NAV_GROUPS.find((group) => group.id === 'scan');
    const records = PATIENT_NAV_GROUPS.find((group) => group.id === 'records');
    const visits = PATIENT_NAV_GROUPS.find((group) => group.id === 'visits');

    expect(isNavItemActive(scan, '/patients/p1/capture')).toBe(true);
    expect(isNavItemActive(scan, '/patients/p1/prescription')).toBe(true);
    expect(isNavItemActive(records, '/card')).toBe(true);
    expect(isNavItemActive(records, '/dose-history')).toBe(true);
    expect(isNavItemActive(visits, '/doctor-mode')).toBe(true);
    expect(getActiveGroup('/scan')).toBeNull();
  });

  it('builds clean 2-letter initials for the circular user avatar', () => {
    expect(getInitials('Demo Patient Two')).toBe('DT');
    expect(getInitials('Dr. Asha Rao')).toBe('AR');
    expect(getInitials('Aman')).toBe('AM');
    expect(getInitials('')).toBe('RX');
  });
});
