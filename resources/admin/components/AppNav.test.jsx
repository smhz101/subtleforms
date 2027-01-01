/**
 * The Submissions badge in the plugin navigation is the number of unread
 * entries, the same as in the WordPress menu and the admin bar, with a tooltip
 * and a screen reader label that say what it counts.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
jest.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/' }),
  useNavigate: () => jest.fn(),
}));

import AppNav, { NAV_ITEMS } from './AppNav';
import { setMenuUnread } from '../utils/menuBadges';

global.IS_REACT_ACT_ENVIRONMENT = true;

function mount() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<AppNav />));
  return { container, unmount: () => { act(() => root.unmount()); container.remove(); } };
}

afterEach(() => {
  delete window.subtleformsAdmin;
});

describe('AppNav Submissions badge', () => {
  const number = (container) => container.querySelector('.sf-appnav__count [aria-hidden="true"]')?.textContent;

  test('shows the unread count in full and says what it is', () => {
    window.subtleformsAdmin = { unreadCount: 1234 };
    const { container, unmount } = mount();
    const label = (1234).toLocaleString() + ' unread entries';
    expect(number(container)).toBe((1234).toLocaleString());
    expect(container.querySelector('.sf-appnav__count').getAttribute('title')).toBe(label);
    expect(container.querySelector('.sf-appnav__count .screen-reader-text').textContent).toBe(label);
    unmount();
  });

  test('follows the count and goes away at zero', () => {
    window.subtleformsAdmin = { unreadCount: 2 };
    const { container, unmount } = mount();
    act(() => setMenuUnread(1));
    expect(number(container)).toBe('1');
    expect(container.querySelector('.sf-appnav__count').getAttribute('title')).toBe('1 unread entry');
    act(() => setMenuUnread(0));
    expect(container.querySelector('.sf-appnav__count')).toBeNull();
    unmount();
  });
});

describe('AppNav names', () => {
  test('every link keeps its label in the page and has it as a tooltip', () => {
    const { container, unmount } = mount();
    const links = [...container.querySelectorAll('.sf-appnav__link')];
    expect(links.map((link) => link.getAttribute('title'))).toEqual(NAV_ITEMS.map((item) => item.label));
    expect(links.map((link) => link.querySelector('.sf-appnav__label').textContent)).toEqual(
      NAV_ITEMS.map((item) => item.label)
    );
    unmount();
  });
});
