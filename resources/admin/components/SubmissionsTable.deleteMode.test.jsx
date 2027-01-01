/**
 * Deleting from the entries table: Move to Trash outside the Trash, Delete
 * permanently inside it, whatever a saved delete_behavior says. Only the
 * network is faked.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { select } from '@wordpress/data';
import { testClient } from '../../../tests/js/queryWrapper';
import { fakeServer, settingsAnswer } from '../../../tests/js/fakeServer';

jest.mock('./SubmissionsTable.scss', () => ({}));
jest.mock('./DataTable.scss', () => ({}));
jest.mock('@wordpress/notices', () => {
  const { createReduxStore, register } = require('@wordpress/data');
  const add = (status) => (content, options = {}) => ({ type: 'ADD', notice: { status, content, ...options } });
  const store = createReduxStore('core/notices', {
    reducer: (state = [], action) => (action.type === 'ADD' ? [...state, action.notice] : state),
    actions: { createSuccessNotice: add('success'), createErrorNotice: add('error') },
    selectors: { getNotices: (state) => state },
  });
  register(store);
  return { store };
}, { virtual: true });

import SubmissionsTable from './SubmissionsTable';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
const row = (id, status = 'none') => ({ id, form_id: 1, form_title: 'Contact', status, is_read: 0, starred: 0, created_at: '2026-10-01 10:00:00', payload: { name: `Person ${id}` } });

let host;
let root;
let calls;

async function mount(behavior, total = 2, statusFilter, warnings = []) {
  seenBefore = select('core/notices').getNotices().length;
  calls = fakeServer((method, path) => {
    if (path.startsWith('/subtleforms/v1/settings')) return settingsAnswer({ delete_behavior: behavior });
    if (path.startsWith('/subtleforms/v1/submissions/bulk')) return { data: { updated: [1] } };
    if (path.startsWith('/subtleforms/v1/submissions')) return { data: [row(1, statusFilter), row(2, statusFilter)], meta: { total } };
    if (path.startsWith('/subtleforms/v1/delete-notices')) return { data: { notices: warnings } };
    return {};
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(
    <QueryClientProvider client={testClient()}><SubmissionsTable statusFilter={statusFilter} /></QueryClientProvider>
  ));
  await flush();
  await flush();
}
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = '';
});

// The table is the compact list in jsdom (no width), a table row otherwise.
// Open the row's "More actions" menu, then find an item in its popover.
const openRowMenu = (id) => act(async () => { host.querySelector(`button[aria-label="More actions for entry #${id}"]`).click(); });
const menuItem = (label) => [...document.querySelectorAll('[role="menuitem"]')].find((i) => i.textContent.trim() === label);
const click = (el) => act(async () => { el.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
const bulkBar = () => host.querySelector('.sf-data-table__bulk-actions');
const bulkButton = (label) => [...bulkBar().querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim() === label);
const selectRow = (id) => click(host.querySelector(`input[aria-label="Select row ${id}"]`));
const dialog = () => document.querySelector('[role="dialog"]');
const bulkPosts = () => calls.filter((c) => c.path.startsWith('/subtleforms/v1/submissions/bulk'));
const deletes = () => calls.filter((c) => c.method === 'DELETE');
// The store outlives a test, so count from where this test began.
let seenBefore = 0;
const notices = () => select('core/notices').getNotices().slice(seenBefore);

describe('Delete permanently in the Trash', () => {
  test('the row button asks first and sends nothing until confirmed', async () => {
    await mount('soft', 2, 'trash');
    await openRowMenu(1);
    expect(menuItem('Move to Trash')).toBeFalsy();
    await click(menuItem('Delete permanently'));
    expect(dialog()).toBeTruthy();
    expect(dialog().textContent).toContain('This cannot be undone');
    expect(deletes()).toHaveLength(0);
    expect(bulkPosts()).toHaveLength(0);
    const cancel = [...dialog().querySelectorAll('button')].find((b) => b.textContent === 'Cancel');
    await click(cancel);
    expect(dialog()).toBeFalsy();
    expect(deletes()).toHaveLength(0);
    expect(notices()).toHaveLength(0);
  });

  test('confirming the row dialog sends force=1', async () => {
    await mount('soft', 2, 'trash');
    await openRowMenu(1);
    await click(menuItem('Delete permanently'));
    await click([...dialog().querySelectorAll('button')].find((b) => b.textContent === 'Delete permanently'));
    await flush();
    expect(deletes().map((c) => c.path)).toEqual(['/subtleforms/v1/submissions/1?force=1']);
  });

  test('the bulk button asks first, then deletes for good with no Undo', async () => {
    await mount('soft', 2, 'trash');
    await selectRow(1);
    expect(bulkButton('Move to Trash')).toBeFalsy();
    await click(bulkButton('Delete permanently'));
    await flush();
    expect(dialog()).toBeTruthy();
    expect(bulkPosts()).toHaveLength(0);
    const confirm = [...dialog().querySelectorAll('button')].find((b) => b.textContent === 'Delete permanently');
    await click(confirm);
    await flush();
    expect(bulkPosts().map((c) => c.data)).toEqual([{ ids: [1], action: 'delete' }]);
    expect(notices().flatMap((n) => n.actions || [])).toHaveLength(0);
  });

  test('on every matching entry it asks with the permanent wording', async () => {
    await mount('soft', 30, 'trash');
    await selectRow(1);
    await click(bulkButton('Select all 30'));
    await click(bulkButton('Delete permanently'));
    await flush();
    expect(calls.filter((c) => c.path.startsWith('/subtleforms/v1/delete-notices'))).toHaveLength(1);
    expect(dialog().textContent).toContain('Delete 30 entries permanently? Their uploaded files are deleted too. This cannot be undone.');
    expect(bulkPosts()).toHaveLength(0);
    await click([...dialog().querySelectorAll('button')].find((b) => b.textContent === 'Delete permanently'));
    await flush();
    expect(bulkPosts().map((c) => c.data)).toEqual([{ match: true, action: 'delete', status: 'trash' }]);
  });
});

describe.each(['soft', 'hard'])('Move to Trash with a saved %s setting', (saved) => {
  test('the row button moves to the Trash at once and the snackbar offers a working Undo', async () => {
    await mount(saved);
    await openRowMenu(1);
    expect(menuItem('Delete permanently')).toBeFalsy();
    await click(menuItem('Move to Trash'));
    await flush();
    expect(dialog()).toBeFalsy();
    expect(bulkPosts().map((c) => c.data)).toEqual([{ ids: [1], action: 'trash' }]);
    const [notice] = notices();
    expect(notice.type).toBe('snackbar');
    expect(notice.actions.map((a) => a.label)).toEqual(['Undo']);
    await act(async () => { await notice.actions[0].onClick(); });
    expect(bulkPosts().map((c) => c.data.action)).toEqual(['trash', 'untrash']);
    expect(bulkPosts()[1].data.ids).toEqual([1]);
  });

  test('the bulk button says Move to Trash and sends the trash request at once', async () => {
    await mount(saved);
    await selectRow(1);
    expect(bulkButton('Delete permanently')).toBeFalsy();
    await click(bulkButton('Move to Trash'));
    await flush();
    expect(dialog()).toBeFalsy();
    expect(bulkPosts().map((c) => c.data)).toEqual([{ ids: [1], action: 'trash' }]);
  });
});

describe('Move to Trash when an add-on has a warning', () => {
  const PAID = 'This entry has a payment of $50.00.';
  const DONATION = 'This entry has an active monthly donation of $10.00.';
  const asked = () => calls.filter((c) => c.path.startsWith('/subtleforms/v1/delete-notices')).map((c) => c.data);
  const press = (label) => click([...dialog().querySelectorAll('button')].find((b) => b.textContent === label));

  test('the row menu asks first; Cancel moves nothing', async () => {
    await mount('soft', 2, undefined, [PAID, DONATION]);
    await openRowMenu(1);
    await click(menuItem('Move to Trash'));
    await flush();
    expect(asked()).toEqual([{ type: 'move_to_trash', ids: [1] }]);
    expect(dialog().textContent).toContain('Move this entry to the Trash?');
    expect(dialog().textContent).toContain(PAID);
    expect(dialog().textContent).toContain(DONATION);
    expect(bulkPosts()).toHaveLength(0);
    await press('Cancel');
    expect(dialog()).toBeFalsy();
    expect(bulkPosts()).toHaveLength(0);
  });

  test('confirming moves it, still with Undo', async () => {
    await mount('soft', 2, undefined, [PAID]);
    await openRowMenu(1);
    await click(menuItem('Move to Trash'));
    await flush();
    await press('Move to Trash');
    await flush();
    expect(dialog()).toBeFalsy();
    expect(bulkPosts().map((c) => c.data)).toEqual([{ ids: [1], action: 'trash' }]);
    expect(notices()[0].actions.map((a) => a.label)).toEqual(['Undo']);
  });

  test('the bulk button asks once for the picked entries', async () => {
    await mount('soft', 2, undefined, [PAID]);
    await selectRow(1);
    await selectRow(2);
    await click(bulkButton('Move to Trash'));
    await flush();
    expect(asked()).toEqual([{ type: 'move_to_trash', ids: [1, 2] }]);
    expect(dialog().textContent).toContain('Move 2 entries to the Trash?');
    expect(bulkPosts()).toHaveLength(0);
  });

  test('on every matching entry the confirm shows the warning, asked with the filters', async () => {
    await mount('soft', 30, 'spam', [PAID]);
    await selectRow(1);
    await click(bulkButton('Select all 30'));
    await click(bulkButton('Move to Trash'));
    await flush();
    expect(asked()).toEqual([{ type: 'move_to_trash', match: true, status: 'spam' }]);
    expect(dialog().textContent).toContain('Move 30 entries to the Trash?');
    expect(dialog().textContent).toContain(PAID);
    await press('Move to Trash');
    await flush();
    expect(bulkPosts().map((c) => c.data)).toEqual([{ match: true, action: 'trash', status: 'spam' }]);
  });
});
