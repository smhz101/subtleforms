import { setMenuUnread, shiftMenuUnread } from './menuBadges';

const badge = (count, label) =>
  `<span class="awaiting-mod count-${count}"><span class="pending-count" aria-hidden="true">${label}</span><span class="screen-reader-text">${count} unread entries</span></span>`;

beforeEach(() => {
  window.subtleformsAdmin = { unreadCount: 3 };
  document.body.innerHTML = `
    <ul><li id="toplevel_page_subtleforms">
      <a href="admin.php?page=subtleforms"><div class="wp-menu-name">Subtle Forms</div></a>
      <ul class="wp-submenu"><li><a href="admin.php?page=subtleforms-submissions">Submissions ${badge(3, 3)}</a></li></ul>
    </li></ul>
    <ul>
      <li id="wp-admin-bar-subtleforms"><a href="http://localhost/wp-admin/admin.php?page=subtleforms-submissions&tab=unread"><span class="screen-reader-text sf-ab-name">Subtle Forms</span><span class="ab-label awaiting-mod pending-count count-3" aria-hidden="true">3</span><span class="screen-reader-text">3 unread entries</span></a>
        <ul><li id="wp-admin-bar-subtleforms-submissions"><a href="#">Submissions <span class="sf-ab-count">3</span></a></li></ul>
      </li>
    </ul>`;
});

afterEach(() => {
  delete window.subtleformsAdmin;
  document.body.innerHTML = '';
});

const menuLabels = () => [...document.querySelectorAll('.pending-count:not(.ab-label)')].map((n) => n.textContent);
const barLink = () => document.querySelector('#wp-admin-bar-subtleforms > a');
const unread = { id: 1, status: 'completed', is_read: 0 };

test('writes the same number everywhere, and none beside the plugin name in the menu', () => {
  setMenuUnread(12);
  expect(menuLabels()).toEqual(['12']);
  expect(document.querySelector('.wp-menu-name').textContent).toBe('Subtle Forms');
  expect(document.querySelector('.awaiting-mod').className).toBe('awaiting-mod count-10');
  expect(barLink().querySelector('.awaiting-mod').textContent).toBe('12');
  expect(barLink().querySelector('.screen-reader-text:not(.sf-ab-name)').textContent).toBe('12 unread entries');
  expect(document.querySelector('.sf-ab-count').textContent).toBe('12');
});

test('removes the badges at zero and brings them back', () => {
  setMenuUnread(0);
  expect(document.querySelector('.awaiting-mod, .sf-ab-count, .screen-reader-text:not(.sf-ab-name)')).toBeNull();
  // The toolbar item still has its name.
  expect(barLink().textContent).toBe('Subtle Forms');
  expect(barLink().href).not.toContain('tab=unread');
  setMenuUnread(1);
  expect(menuLabels()).toEqual(['1']);
  expect(barLink().href).toContain('tab=unread');
  expect(barLink().querySelector('.screen-reader-text:not(.sf-ab-name)').textContent).toBe('1 unread entry');
});

test('moves by what changed', () => {
  shiftMenuUnread([{ before: unread, after: { ...unread, is_read: 1 } }]);
  expect(menuLabels()).toEqual(['2']);
  shiftMenuUnread([{ before: unread, after: { ...unread, status: 'trash' } }]);
  expect(menuLabels()).toEqual(['1']);
  // Spam is not in the count, so reading it changes nothing.
  const spam = { ...unread, status: 'spam' };
  shiftMenuUnread([{ before: spam, after: { ...spam, is_read: 1 } }]);
  expect(menuLabels()).toEqual(['1']);
});
