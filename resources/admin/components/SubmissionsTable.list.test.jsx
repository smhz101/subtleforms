/**
 * The Submissions list: ID column sort, the keyboard route into an entry,
 * unread text for screen readers and the page numbers.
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

describe('page numbers', () => {
  // A server with 2,400 entries that answers with the rows that were asked for.
  const TOTAL = 2400;
  const answer = (url, total = TOTAL) => {
    const query = new URLSearchParams(url.split('?')[1]);
    const offset = Number(query.get('offset'));
    const size = Math.max(0, Math.min(Number(query.get('per_page')), total - offset));
    return list(total, Array.from({ length: size }, (_, i) => row(offset + i + 1)));
  };
  const offsets = () => apiGet.mock.calls.map(([url]) => Number(new URLSearchParams(url.split('?')[1]).get('offset')));
  const button = (name) => host.querySelector(`button[aria-label="${name}"]`);
  const open = async (name) => {
    await act(async () => { button(name).click(); });
    await flush();
  };
  const range = () => host.querySelector('.sf-data-table__pagination-info-text').textContent;
  const current = () => host.querySelector('[aria-current="page"]').textContent;
  const firstId = () => host.querySelector('tbody tr td[data-column="number"]').textContent;

  beforeEach(() => apiGet.mockImplementation((url) => Promise.resolve(answer(url))));

  test('the last page opens with one request, not every page before it', async () => {
    render({});
    await flush();
    expect(range()).toBe('1 to 20 of 2400');
    await open('Page 120');
    expect(offsets()).toEqual([0, 2300]);
    expect(range()).toBe('2381 to 2400 of 2400');
    expect(current()).toBe('120');
    expect(firstId()).toContain('2381');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(20);
  });

  test('the same in the root the admin app uses, where each update renders on its own', async () => {
    const legacy = require('react-dom');
    const place = document.createElement('div');
    document.body.appendChild(place);
    const quiet = jest.spyOn(console, 'error').mockImplementation(() => {});
    global.IS_REACT_ACT_ENVIRONMENT = false;
    const wait = () => new Promise((resolve) => setTimeout(resolve, 20));
    const text = () => place.querySelector('tbody tr td[data-column="number"]').textContent;
    const press = async (name) => {
      place.querySelector(`button[aria-label="${name}"]`).click();
      await wait();
    };
    try {
      legacy.render(<SubmissionsTable />, place);
      await wait();
      await press('Page 120');
      expect(offsets()).toEqual([0, 2300]);
      expect(text()).toContain('2381');
      await press('Previous page');
      expect(text()).toContain('2361');
      expect(offsets()).toEqual([0, 2300]);
    } finally {
      legacy.unmountComponentAtNode(place);
      global.IS_REACT_ACT_ENVIRONMENT = true;
      quiet.mockRestore();
    }
    render({});
    await flush();
  });

  test('going back from a jump loads the pages before it, and page 1 again', async () => {
    render({});
    await flush();
    await open('Page 120');
    for (const page of [119, 118, 117, 116, 115]) {
      await open('Previous page');
      expect(current()).toBe(String(page));
      expect(firstId()).toContain(String((page - 1) * 20 + 1));
    }
    await open('Page 1');
    expect(firstId()).toContain('1');
    expect(range()).toBe('1 to 20 of 2400');
  });

  test('next goes on past the loaded pages after a jump', async () => {
    render({});
    await flush();
    await open('Page 120');
    await open('Page 117');
    await open('Page 116');
    await open('Page 115');
    await open('Next page');
    await open('Next page');
    expect(current()).toBe('117');
    expect(firstId()).toContain('2321');
  });

  test('the rows on screen stay until the page is here', async () => {
    render({});
    await flush();
    let arrive;
    apiGet.mockImplementation((url) => new Promise((resolve) => { arrive = () => resolve(answer(url)); }));
    await open('Page 120');
    expect(current()).toBe('1');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(20);
    expect(host.querySelector('.is-turning-page')).toBeTruthy();
    await act(async () => { arrive(); });
    await flush();
    expect(current()).toBe('120');
    expect(host.querySelector('.is-turning-page')).toBeNull();
  });

  test('a loaded page clicked meanwhile wins over the jump', async () => {
    render({});
    await flush();
    let arrive;
    apiGet.mockImplementation((url) => new Promise((resolve) => { arrive = () => resolve(answer(url)); }));
    await open('Page 120');
    const late = arrive;
    await open('Page 2');
    await act(async () => { late(); });
    await flush();
    expect(current()).toBe('2');
    expect(firstId()).toContain('21');
  });

  test('a page that cannot load keeps the rows and says so', async () => {
    render({});
    await flush();
    apiGet.mockResolvedValue({ ok: false, status: 500, headers: { get: () => null }, body: null });
    await open('Page 120');
    expect(current()).toBe('1');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(20);
    expect(host.textContent).toContain('Entries could not be loaded.');
  });

  test('entries that went meanwhile: the last page that is left opens', async () => {
    render({});
    await flush();
    apiGet.mockImplementation((url) => Promise.resolve(answer(url, 2310)));
    await open('Page 120');
    expect(current()).toBe('116');
    expect(firstId()).toContain('2301');
  });

  test('the arrows of an open entry cross into the batch before', async () => {
    const ref = { current: null };
    render({ ref });
    await flush();
    await open('Page 120');
    let step;
    await act(async () => { step = await ref.current.step(2301, 'prev'); });
    expect(step).toEqual({ id: 2300 });
    await flush();
    expect(current()).toBe('115');
  });

  test('one page shows the count and no numbers', async () => {
    apiGet.mockResolvedValue(list(2));
    render({});
    await flush();
    expect(range()).toBe('1 to 2 of 2');
    expect(host.querySelector('nav[aria-label="Pages"]')).toBeNull();
  });
});

describe('the empty text', () => {
  test('a tab alone is not a filter', async () => {
    apiGet.mockResolvedValue(list(0, []));
    render({ statusFilter: 'trash' });
    await flush();
    expect(host.textContent).toContain('sends one of your forms.');
    expect(host.textContent).not.toContain('clear the filters');
  });

  test('with a filter it says to clear the filters', async () => {
    apiGet.mockResolvedValue(list(0, []));
    render({ statusFilter: 'trash', searchTerm: 'x' });
    await flush();
    expect(host.textContent).toContain('clear the filters');
  });
});
