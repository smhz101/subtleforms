/**
 * The Submissions list: ID column sort, the keyboard route into an entry,
 * unread text for screen readers and the paging wording.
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

import { apiGet } from '../utils/api';
import SubmissionsTable from './SubmissionsTable';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const row = (id, extra = {}) => ({ id, form_id: 1, form_title: 'Contact', status: 'none', is_read: 1, starred: 0, created_at: '2026-10-01 10:00:00', payload: {}, ...extra });
const list = (total, rows = [row(1), row(2)]) => ({
  ok: true,
  status: 200,
  headers: { get: () => String(total) },
  body: { data: rows, meta: { total } },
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


const lastQuery = () => new URLSearchParams(apiGet.mock.calls[apiGet.mock.calls.length - 1][0].split('?')[1]);
const label = (text) => Array.from(host.querySelectorAll('button')).find((b) => b.textContent.trim() === text);

beforeEach(() => {
  apiGet.mockReset();
  apiGet.mockResolvedValue(list(2));
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 1200, height: 0, top: 0, left: 0, right: 1200, bottom: 0 });
});
afterEach(() => jest.restoreAllMocks());

describe('the star without the Submitter column', () => {
  const menuLabels = async () => {
    await act(async () => { host.querySelector('button[aria-label="More actions for entry #1"]').click(); });
    return [...document.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent);
  };

  test('hidden Submitter: the row menu offers the star', async () => {
    render({ visibleColumns: ['number', 'form_title', 'status', 'created_at'] });
    await flush();
    expect(host.querySelector('.sf-submissions-table__star-btn')).toBeNull();
    expect(await menuLabels()).toContain('Star');
  });

  test('visible Submitter: the star is beside the sender, not in the menu', async () => {
    render({ visibleColumns: ['id', 'number', 'status', 'created_at'] });
    await flush();
    expect(host.querySelector('.sf-submissions-table__star-btn')).toBeTruthy();
    expect(await menuLabels()).not.toContain('Star');
  });
});

describe('ID column sort', () => {
  test('the list starts newest first', async () => {
    render({});
    await flush();
    expect(lastQuery().get('orderby')).toBe('created_at');
    expect(lastQuery().get('order')).toBe('desc');
  });

  test('sorting by the ID column asks the server for orderby=id', async () => {
    render({});
    await flush();
    const th = host.querySelector('th[data-column="number"]');
    expect(th.textContent).toBe('ID');
    act(() => th.click());
    await flush();
    expect(lastQuery().get('orderby')).toBe('id');
    expect(lastQuery().get('order')).toBe('desc');
    expect(host.querySelector('th[data-column="number"]').getAttribute('aria-sort')).toBe('descending');
    act(() => host.querySelector('th[data-column="number"]').click());
    await flush();
    expect(lastQuery().get('orderby')).toBe('id');
    expect(lastQuery().get('order')).toBe('asc');
  });

  test('the Submitter column is not sortable', async () => {
    render({});
    await flush();
    expect(host.querySelector('th[data-column="id"]').textContent).toBe('Submitter');
    expect(host.querySelector('th[data-column="id"]').getAttribute('aria-sort')).toBeNull();
  });
});

describe('opening an entry from the keyboard', () => {
  const entry = (id, extra = {}) => row(id, { payload: { name: 'Ada Lovelace', email: 'ada@example.com' }, ...extra });

  test('the name is a button that opens its entry without a row click', async () => {
    apiGet.mockResolvedValue(list(1, [entry(5)]));
    const onRowClick = jest.fn();
    render({ onRowClick });
    await flush();
    const open = host.querySelector('button.sf-sub-entry__name');
    expect(open).toBeTruthy();
    expect(open.textContent).toBe('Ada Lovelace');
    expect(host.querySelector('.sf-sub-entry__meta').textContent).toBe('ada@example.com');
    act(() => open.click());
    expect(onRowClick).toHaveBeenCalledTimes(1);
    expect(onRowClick.mock.calls[0][0].id).toBe(5);
  });

  test('the button can take focus', async () => {
    apiGet.mockResolvedValue(list(1, [entry(5)]));
    render({});
    await flush();
    const open = host.querySelector('button.sf-sub-entry__name');
    open.focus();
    expect(document.activeElement).toBe(open);
    expect(open.disabled).toBe(false);
    expect(open.tabIndex).toBeGreaterThanOrEqual(0);
  });

  test('an entry with no name or email reads Anonymous', async () => {
    render({});
    await flush();
    expect(host.querySelector('button.sf-sub-entry__name').textContent).toBe('Anonymous');
  });

  test('the compact row has the same button', async () => {
    apiGet.mockResolvedValue(list(1, [entry(5)]));
    jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: 300, height: 0, top: 0, left: 0, right: 300, bottom: 0 });
    const onRowClick = jest.fn();
    render({ onRowClick });
    await flush();
    const open = host.querySelector('button.sf-sub-compact__title');
    expect(open).toBeTruthy();
    act(() => open.click());
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });
});

describe('unread entries', () => {
  const unreadText = (r) => r.querySelector('.screen-reader-text');

  test('an unread entry says so to screen readers, a read one does not', async () => {
    apiGet.mockResolvedValue(list(2, [row(1, { is_read: 0 }), row(2, { is_read: 1 })]));
    render({});
    await flush();
    const [first, second] = Array.from(host.querySelectorAll('tbody tr'));
    expect(first.querySelector('.sf-sub-entry').classList.contains('is-unread')).toBe(true);
    expect(unreadText(first.querySelector('.sf-sub-entry__name')).textContent.trim()).toBe('(unread)');
    expect(second.querySelector('.sf-sub-entry').classList.contains('is-unread')).toBe(false);
    expect(second.querySelector('.sf-sub-entry__name .screen-reader-text')).toBeNull();
  });
});

describe('paging words', () => {
  const many = () => list(120, [row(1), row(2)]);

  test('sorted by date, newest first, the buttons say Newer and Older', async () => {
    apiGet.mockResolvedValue(many());
    render({});
    await flush();
    expect(label('Newer')).toBeTruthy();
    expect(label('Older')).toBeTruthy();
    expect(label('Previous')).toBeUndefined();
    expect(label('Next')).toBeUndefined();
  });

  test('another sort says Previous and Next', async () => {
    apiGet.mockResolvedValue(many());
    render({});
    await flush();
    act(() => host.querySelector('th[data-column="number"]').click());
    await flush();
    expect(label('Previous')).toBeTruthy();
    expect(label('Next')).toBeTruthy();
    expect(label('Newer')).toBeUndefined();
    expect(label('Older')).toBeUndefined();
  });

  test('date sorted oldest first says Previous and Next', async () => {
    apiGet.mockResolvedValue(many());
    render({});
    await flush();
    // The date column is already newest first; a click flips it.
    act(() => host.querySelector('th[data-column="created_at"]').click());
    await flush();
    expect(lastQuery().get('order')).toBe('asc');
    expect(label('Previous')).toBeTruthy();
    expect(label('Older')).toBeUndefined();
  });
});
