/**
 * Select every entry that matches the view (#143): the bulk bar, the request the
 * bulk action sends, the confirm for destructive actions, and when the
 * "all matching" state ends.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';

jest.mock('./SubmissionsTable.scss', () => ({}));
jest.mock('./DataTable.scss', () => ({}));
jest.mock('@wordpress/notices', () => {
  const { createReduxStore, register } = require('@wordpress/data');
  const store = createReduxStore('core/notices', {
    reducer: (state = {}) => state,
    actions: {
      createSuccessNotice: () => ({ type: 'NOOP' }),
      createErrorNotice: () => ({ type: 'NOOP' }),
    },
  });
  register(store);
  return { store };
}, { virtual: true });
jest.mock('../utils/api', () => ({
  apiGet: jest.fn(),
  apiPost: jest.fn(),
  apiPut: jest.fn(),
  apiDelete: jest.fn(),
}));
jest.mock('../data', () => ({
  useSettings: () => ({ data: {} }),
  apiClient: { get: jest.fn(), post: jest.fn() },
}));

import { apiGet, apiPost } from '../utils/api';
import { apiClient } from '../data';
import SubmissionsTable from './SubmissionsTable';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const row = (id) => ({ id, form_id: 1, form_title: 'Contact', status: 'none', is_read: 0, starred: 0, created_at: '2026-10-01 10:00:00', payload: {} });
const list = (total) => ({
  ok: true,
  status: 200,
  headers: { get: () => String(total) },
  body: { data: [row(1), row(2)], meta: { total } },
});

let host;
let root;
const render = (props) => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<SubmissionsTable {...props} />));
};
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = '';
});

const status = () => host.querySelector('[role="status"]');
const tickRow = async (id) => {
  act(() => host.querySelector(`input[aria-label="Select row ${id}"]`).click());
  await flush();
};
const rowBox = (id) => host.querySelector(`input[aria-label="Select row ${id}"]`);
const bar = () => host.querySelector('[role="toolbar"]');
const barButtons = () => Array.from(bar().querySelectorAll('button')).map((b) => b.getAttribute('aria-label') || b.textContent.trim());
const dialog = () => document.querySelector('[role="dialog"]');
const dialogButton = (text) => Array.from(dialog().querySelectorAll('button')).find((b) => b.textContent.trim() === text);
const LINK = `Select all ${(4991).toLocaleString()}`;
const ALL = `All ${(4991).toLocaleString()} selected`;
const selectAllMatching = () => act(() => buttonByText(LINK).click());
const openMore = () => act(async () => { bar().querySelector('button[aria-label="More actions"]').click(); });
const menuLabels = () => Array.from(document.querySelectorAll('[role="menuitem"]')).map((i) => i.textContent.trim());
const tickAll = async () => {
  act(() => host.querySelector('input[aria-label="Select all"]').click());
  await flush();
};
const buttonByText = (text) =>
  Array.from(document.body.querySelectorAll('button')).find((b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text);

beforeEach(() => {
  apiGet.mockReset();
  apiPost.mockResolvedValue({ ok: true, body: { data: { notices: [] } } });
  apiClient.post.mockReset();
  apiClient.post.mockResolvedValue({ affected: 5000 });
});

describe('select all matching (#143)', () => {
  test('the link shows with 2 of many selected', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({ statusFilter: 'unread' });
    await flush();
    expect(status()).toBeNull();
    await tickRow(1);
    await tickRow(2);
    expect(status().textContent).toBe('2 selected');
    expect(buttonByText(LINK)).toBeDefined();
    expect(host.querySelector('.sf-data-table__match-bar')).toBeNull();
  });

  test('no link when everything that matches is selected', async () => {
    apiGet.mockResolvedValue(list(2));
    render({});
    await flush();
    await tickAll();
    expect(status().textContent).toBe('2 selected');
    expect(buttonByText('Select all 2')).toBeUndefined();
  });

  test('when every match is on the page the link only ticks the page', async () => {
    apiGet.mockResolvedValue(list(2));
    render({});
    await flush();
    await tickRow(1);
    act(() => buttonByText('Select all 2').click());
    expect(rowBox(2).checked).toBe(true);
    expect(status().textContent).toBe('2 selected');
    act(() => buttonByText('Mark read').click());
    await flush();
    expect(apiClient.post.mock.calls[0][1]).toEqual({ ids: [1, 2], action: 'read' });
  });

  test('clicking the link selects all and ticks the page; an action sends match and filters, not ids', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({ statusFilter: 'unread', searchTerm: 'ann', formId: 3 });
    await flush();
    await tickRow(1);
    selectAllMatching();
    expect(status().textContent).toBe(ALL);
    expect(rowBox(1).checked).toBe(true);
    expect(rowBox(2).checked).toBe(true);
    expect(buttonByText(LINK)).toBeUndefined();
    act(() => buttonByText('Mark read').click());
    await flush();
    expect(dialog()).toBeNull();
    expect(apiClient.post).toHaveBeenCalledTimes(1);
    const [path, body] = apiClient.post.mock.calls[0];
    expect(path).toBe('/submissions/bulk');
    expect(body).toEqual({ match: true, action: 'read', form_id: 3, status: 'unread', search: 'ann' });
    expect(status()).toBeNull();
  });

  test('unticking a row ends the all matching state', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({});
    await flush();
    await tickAll();
    selectAllMatching();
    await tickRow(2);
    expect(status().textContent).toBe('1 selected');
    expect(buttonByText(LINK)).toBeDefined();
  });

  test('Clear selection clears the ticks and the all matching state', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({});
    await flush();
    await tickAll();
    selectAllMatching();
    act(() => buttonByText('Clear selection').click());
    expect(bar()).toBeNull();
    expect(rowBox(1).checked).toBe(false);
    await tickRow(1);
    expect(status().textContent).toBe('1 selected');
  });

  test('the bar and its More menu on the All tab', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({});
    await flush();
    await tickRow(1);
    expect(barButtons()).toEqual([LINK, 'Clear selection', 'Mark read', 'Star', 'Mark as spam', 'Export selected (CSV)', 'More actions', 'Move to Trash']);
    await openMore();
    expect(menuLabels()).toEqual(['Mark unread', 'Remove star', 'Mark as flagged']);
  });

  test('the Trash tab offers Restore and Delete permanently, and no More menu', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({ statusFilter: 'trash' });
    await flush();
    await tickRow(1);
    expect(barButtons()).toEqual([LINK, 'Clear selection', 'Restore', 'Delete permanently']);
  });

  test('a trash confirm names the action', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({});
    await flush();
    await tickAll();
    selectAllMatching();
    act(() => buttonByText('Move to Trash').click());
    await flush();
    expect(dialog().textContent).toContain('Move entries to the Trash');
    expect(dialog().textContent).toContain(`Move ${(4991).toLocaleString()} entries to the Trash?`);
    act(() => dialogButton('Cancel').click());
    expect(apiClient.post).not.toHaveBeenCalled();
    act(() => buttonByText('Move to Trash').click());
    await flush();
    act(() => dialogButton('Move to Trash').click());
    await flush();
    expect(apiClient.post.mock.calls[0][1]).toEqual({ match: true, action: 'trash' });
  });

  test('a spam confirm names the action', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({});
    await flush();
    await tickAll();
    selectAllMatching();
    act(() => buttonByText('Mark as spam').click());
    await flush();
    expect(dialog().textContent).toContain('Mark entries as spam');
    expect(dialog().textContent).toContain(`Mark ${(4991).toLocaleString()} entries as spam?`);
    act(() => dialogButton('Mark as spam').click());
    await flush();
    expect(apiClient.post.mock.calls[0][1]).toEqual({ match: true, action: 'spam' });
  });

  test('a delete confirm names the action', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({ statusFilter: 'trash' });
    await flush();
    await tickAll();
    selectAllMatching();
    act(() => buttonByText('Delete permanently').click());
    await flush();
    await flush();
    expect(dialog().textContent).toContain('Delete entries permanently');
    expect(dialog().textContent).toContain(`Delete ${(4991).toLocaleString()} entries permanently? Their uploaded files are deleted too. This cannot be undone.`);
    act(() => dialogButton('Delete permanently').click());
    await flush();
    expect(apiClient.post.mock.calls[0][1]).toEqual({ match: true, action: 'delete', status: 'trash' });
  });

  test('a new search ends the all matching state', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({ searchTerm: '' });
    await flush();
    await tickAll();
    selectAllMatching();
    expect(status().textContent).toBe(ALL);
    act(() => root.render(<SubmissionsTable searchTerm='bob' />));
    await flush();
    expect(host.textContent).not.toContain(ALL);
  });

  test('the Spam tab offers Not spam in match mode and runs it without a confirm', async () => {
    apiGet.mockResolvedValue(list(4991));
    render({ statusFilter: 'spam' });
    await flush();
    await tickAll();
    selectAllMatching();
    expect(buttonByText('Mark as spam')).toBeUndefined();
    act(() => buttonByText('Not spam').click());
    await flush();
    expect(dialog()).toBeNull();
    expect(apiClient.post.mock.calls[0][1]).toEqual({ match: true, action: 'restore', status: 'spam' });
  });
});
