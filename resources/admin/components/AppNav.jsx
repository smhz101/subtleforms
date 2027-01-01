import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import Icon from '../ui/Icon';
import { getBranding } from '../utils/branding';
import { UNREAD_EVENT, unreadLabel } from '../utils/menuBadges';

/**
 * Primary navigation for the SubtleForms frame.
 *
 * Every item is a real link to its wp-admin URL, so middle-click and "open in
 * new tab" behave like any other admin link. A plain click is intercepted and
 * routed inside the app, which makes switching sections instant.
 */
export const NAV_ITEMS = [
  {
    key: 'dashboard',
    path: '/',
    page: 'subtleforms',
    label: __('Dashboard', 'subtleforms'),
    icon: Icon.LayoutDashboard,
    match: (pathname) => pathname === '/',
  },
  {
    key: 'forms',
    path: '/forms',
    page: 'subtleforms-forms',
    label: __('Forms', 'subtleforms'),
    icon: Icon.FileText,
    match: (pathname) => pathname.startsWith('/forms'),
  },
  {
    key: 'submissions',
    path: '/submissions',
    page: 'subtleforms-submissions',
    label: __('Submissions', 'subtleforms'),
    icon: Icon.Inbox,
    match: (pathname) => pathname.startsWith('/submissions'),
    // Unread entries, the same number as in the WordPress menu and the admin bar.
    count: () => Number(window.subtleformsAdmin?.unreadCount || 0),
  },
  {
    key: 'reports',
    path: '/reports',
    page: 'subtleforms-reports',
    label: __('Reports', 'subtleforms'),
    icon: Icon.BarChart2,
    match: (pathname) => pathname.startsWith('/reports'),
  },
  {
    key: 'settings',
    path: '/settings',
    page: 'subtleforms-settings',
    label: __('Settings', 'subtleforms'),
    icon: Icon.Settings,
    match: (pathname) => pathname.startsWith('/settings'),
  },
];

export default function AppNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const [, redraw] = useState(0);

  // Entries are read, trashed and restored on these screens.
  useEffect(() => {
    const onChange = () => redraw((n) => n + 1);
    window.addEventListener(UNREAD_EVENT, onChange);
    return () => window.removeEventListener(UNREAD_EVENT, onChange);
  }, []);

  return (
    <nav
      className='sf-appnav'
      aria-label={getBranding().name}>
      <ul className='sf-appnav__list'>
        {NAV_ITEMS.map((item) => {
          const isActive = item.match(location.pathname);
          const count = item.count ? item.count() : 0;
          const ItemIcon = item.icon;

          return (
            <li key={item.key} className='sf-appnav__item'>
              <a
                href={`admin.php?page=${item.page}`}
                className={clsx('sf-appnav__link', {
                  'is-active': isActive,
                })}
                aria-current={isActive ? 'page' : undefined}
                // Names the item where the width leaves only its icon.
                title={item.label}
                onClick={(event) => {
                  if (
                    event.defaultPrevented ||
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  ) {
                    return;
                  }
                  event.preventDefault();
                  navigate(item.path);
                }}>
                <ItemIcon className='sf-appnav__icon' size={16} aria-hidden='true' />
                <span className='sf-appnav__label'>{item.label}</span>
                {count > 0 && (
                  <span
                    className='sf-appnav__count'
                    title={unreadLabel(count)}>
                    <span aria-hidden='true'>{count.toLocaleString()}</span>
                    <span className='screen-reader-text'>{unreadLabel(count)}</span>
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
