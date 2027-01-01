/**
 * @file client/src/app/UserMenu.jsx - Circular avatar dropdown containing account settings, caregiver access, sync status, and sign out.
 * @owner A
 * @explain Replaces standalone Settings, role text, and Sign out controls in the topbar with a compact,
 * keyboard-accessible circular user menu.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getInitials } from './navGroups.js';

function MenuIcon({ name }) {
  const props = {
    width: 16,
    height: 16,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
  };
  if (name === 'settings') {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    );
  }
  if (name === 'caregiver') {
    return (
      <svg {...props}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (name === 'sync') {
    return (
      <svg {...props}>
        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M3 3v5h5" />
        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
        <path d="M16 16h5v5" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export function UserMenu({ displayName, email, role, onSignOut }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuId = useId();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const label = displayName || email || 'Rosetta Rx';
  const initials = getInitials(displayName || email, 'RX');
  const roleKey = role ? `profileMenu.role_${role}` : '';

  return (
    <div className="user-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className={'user-avatar' + (open ? ' is-open' : '')}
        aria-label={t('profileMenu.openMenu')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span aria-hidden="true">{initials}</span>
      </button>

      {open && (
        <div id={menuId} className="user-menu-panel" role="menu" aria-label={t('profileMenu.menuLabel')}>
          <div className="user-menu-head">
            <span className="user-avatar user-avatar-sm" aria-hidden="true">{initials}</span>
            <div className="user-menu-identity">
              <strong>{label}</strong>
              {roleKey && <span>{t(roleKey)}</span>}
              {email && displayName && email !== displayName && <small>{email}</small>}
            </div>
          </div>

          <div className="user-menu-list">
            <Link role="menuitem" className="user-menu-item" to="/settings" onClick={() => setOpen(false)}>
              <MenuIcon name="settings" />
              <span>{t('nav.settings')}</span>
            </Link>
            <Link role="menuitem" className="user-menu-item" to="/caregiver" onClick={() => setOpen(false)}>
              <MenuIcon name="caregiver" />
              <span>{t('profileMenu.caregiver')}</span>
            </Link>
            <Link role="menuitem" className="user-menu-item" to="/sync-status" onClick={() => setOpen(false)}>
              <MenuIcon name="sync" />
              <span>{t('profileMenu.syncStatus')}</span>
            </Link>
          </div>

          <div className="user-menu-divider" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="user-menu-item is-danger"
            onClick={() => { setOpen(false); onSignOut(); }}
          >
            <MenuIcon name="signout" />
            <span>{t('nav.signOut')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
