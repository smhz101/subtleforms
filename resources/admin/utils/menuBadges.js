/**
 * Keep the unread bubbles of the WordPress menu, submenu and admin bar in step
 * with entries changed on these screens. The server draws them at page load
 * (AdminMenu::unread_badge and AdminBar), so the markup here follows theirs.
 * The count is always the one of all forms.
 */
import { _n, sprintf } from '@wordpress/i18n';

const countsAsUnread = (entry) =>
  !!entry && !['trash', 'spam', 'preview'].includes(entry.status) && parseInt(entry.is_read, 10) === 0;

function span(className, text, hidden) {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  if (hidden) {
    element.setAttribute('aria-hidden', 'true');
  }
  return element;
}

function screenReaderText(count) {
  return span(
    'screen-reader-text',
    sprintf(
      /* translators: %s: number of unread entries. */
      _n('%s unread entry', '%s unread entries', count, 'subtleforms'),
      count.toLocaleString()
    )
  );
}

function addSpaced(parent, element) {
  if (!/\s$/.test(parent.textContent)) {
    parent.append(' ');
  }
  parent.append(element);
}

function drawMenu(count) {
  document
    .querySelectorAll(
      '#toplevel_page_subtleforms > a .wp-menu-name, #toplevel_page_subtleforms .wp-submenu a[href$="page=subtleforms-submissions"]'
    )
    .forEach((target) => {
      target.querySelector('.awaiting-mod')?.remove();
      if (count < 1) {
        return;
      }
      const badge = span(`awaiting-mod count-${Math.min(count, 10)}`, '');
      badge.append(span('pending-count', count > 9 ? '9+' : count.toLocaleString(), true), screenReaderText(count));
      addSpaced(target, badge);
    });
}

function drawAdminBar(count) {
  const link = document.querySelector('#wp-admin-bar-subtleforms > a');
  if (link) {
    // The name of the item is for screen readers too, and stays.
    link.querySelectorAll('.awaiting-mod, .screen-reader-text:not(.sf-ab-name)').forEach((node) => node.remove());
    if (count > 0) {
      link.append(
        span(`ab-label awaiting-mod pending-count count-${Math.min(count, 99)}`, count.toLocaleString(), true),
        screenReaderText(count)
      );
    }
    // With unread entries the item opens the Unread tab.
    const url = new URL(link.href, window.location.href);
    if (count > 0) {
      url.searchParams.set('tab', 'unread');
    } else {
      url.searchParams.delete('tab');
    }
    link.href = url.toString();
  }
  const child = document.querySelector('#wp-admin-bar-subtleforms-submissions > a');
  if (child) {
    child.querySelector('.sf-ab-count')?.remove();
    if (count > 0) {
      addSpaced(child, span('sf-ab-count', count.toLocaleString()));
    }
  }
}

/**
 * Show the unread count of all forms.
 *
 * @param {number} count Unread entries.
 */
export function setMenuUnread(count) {
  const admin = window.subtleformsAdmin;
  if (!admin || count === Number(admin.unreadCount || 0)) {
    return;
  }
  admin.unreadCount = count;
  drawMenu(count);
  drawAdminBar(count);
}

/**
 * Move the count by what changed, for when the count of all forms is not
 * loaded (a list filtered by form, the entry page).
 *
 * @param {Array<{before: Object|null, after: Object|null}>} changes Entry
 *   states before and after each change.
 */
export function shiftMenuUnread(changes) {
  const delta = changes.reduce(
    (sum, { before, after }) => sum + countsAsUnread(after) - countsAsUnread(before),
    0
  );
  if (delta) {
    setMenuUnread(Math.max(0, Number(window.subtleformsAdmin?.unreadCount || 0) + delta));
  }
}
