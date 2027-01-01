/**
 * @file client/src/app/SectionTabs.jsx - Segmented sub-navigation for grouped patient sections.
 * @owner A
 * @explain Renders calm, one-tap frosted tabs directly below the topbar when viewing Health,
 * Records, or Visits routes so related tools stay grouped without hiding options in hover menus.
 */
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getActiveGroup } from './navGroups.js';

export function SectionTabs({ role, doctorLocked }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  if (doctorLocked || role !== 'patient') return null;
  const group = getActiveGroup(pathname);
  if (!group || !group.tabs.length) return null;

  return (
    <nav className="section-tabs" aria-label={t(group.labelKey)}>
      {group.tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={Boolean(tab.exact)}
          className={({ isActive }) => 'section-tab' + (isActive ? ' is-active' : '')}
        >
          {t(tab.labelKey)}
        </NavLink>
      ))}
    </nav>
  );
}
