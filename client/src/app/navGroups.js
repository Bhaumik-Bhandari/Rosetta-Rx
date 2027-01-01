/**
 * @file client/src/app/navGroups.js - Defines grouped patient navigation and avatar helpers.
 * @owner A
 * @explain Keeps topbar navigation calm by grouping Today, My medicines, and Bag check under Health,
 * record views under Records, and visit tools under Visits. Removes Family and Settings from the primary
 * patient bar (Settings and Caregiver access live in the circular user menu; Caregiver access is also
 * directly available in caretaker/staff navigation).
 */

export const PATIENT_NAV_GROUPS = [
  {
    id: 'health',
    labelKey: 'nav.health',
    to: '/today',
    prefixes: ['/today', '/medicines', '/bag-check'],
    tabs: [
      { to: '/today', labelKey: 'nav.today', exact: true },
      { to: '/medicines', labelKey: 'nav.medicines' },
      { to: '/bag-check', labelKey: 'nav.bagCheck' },
    ],
  },
  {
    id: 'scan',
    labelKey: 'nav.scan',
    to: '/scan',
    prefixes: ['/scan'],
    matchCapture: true,
    tabs: [],
  },
  {
    id: 'records',
    labelKey: 'nav.recordsTab',
    to: '/records',
    prefixes: ['/records', '/card', '/dose-history', '/sync-status', '/conflicts'],
    tabs: [
      { to: '/records', labelKey: 'nav.records', exact: true },
      { to: '/card', labelKey: 'nav.card' },
      { to: '/dose-history', labelKey: 'history.title' },
      { to: '/sync-status', labelKey: 'syncStatus.title' },
    ],
  },
  {
    id: 'visits',
    labelKey: 'nav.visits',
    to: '/visits',
    prefixes: ['/visits', '/booking', '/doctor-mode'],
    tabs: [
      { to: '/visits', labelKey: 'nav.book' },
      { to: '/booking', labelKey: 'nav.book' },
      { to: '/doctor-mode', labelKey: 'nav.showDoctor' },
    ],
  },
];

function pathMatchesPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(prefix + '/');
}

export function isNavItemActive(item, pathname = '/') {
  if (!item) return false;
  if (item.matchCapture && /^\/patients\/[^/]+\/(capture|prescription)$/.test(pathname)) return true;
  if (item.matchCapture && /^\/prescriptions\/[^/]+\/review$/.test(pathname)) return true;
  if (item.id === 'records' && /^\/patients\/[^/]+\/records$/.test(pathname)) return true;
  if (item.id === 'health' && /^\/patients\/[^/]+\/medicines$/.test(pathname)) return true;
  if (item.id === 'health' && /^\/prescriptions\/[^/]+\/(safety|schedule)$/.test(pathname)) return true;
  return item.prefixes.some((prefix) => pathMatchesPrefix(pathname, prefix));
}

export function getActiveGroup(pathname = '/') {
  return PATIENT_NAV_GROUPS.find((group) => group.tabs.length > 0 && isNavItemActive(group, pathname)) || null;
}

export function getInitials(name = '', fallback = 'RX') {
  const cleaned = String(name || '')
    .replace(/\b(dr|mr|mrs|ms|prof)\.?\s+/gi, '')
    .trim();
  if (!cleaned) return fallback;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
