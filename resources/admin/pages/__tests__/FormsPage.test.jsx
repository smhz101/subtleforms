/**
 * The Forms page: tabs, search, paging and the address, the status menu, and
 * Undo after a move to the Trash. Only the network is faked.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { testClient } from '../../../../tests/js/queryWrapper';
import { fakeServer } from '../../../../tests/js/fakeServer';

const mockWidth = { value: 1200 };
const mockNotices = [];
jest.mock('react-router-dom', () => ({ useNavigate: () => () => {} }));
jest.mock('../../hooks/useElementWidth', () => ({ __esModule: true, default: () => [() => {}, mockWidth.value] }));
jest.mock('../../components/AdminShell', () => ({
  __esModule: true,
  default: ({ actions, children }) => <main>{actions}{children}</main>,
}));
jest.mock('../../components/HelpMenu', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/OnboardingWizard', () => ({ __esModule: true, default: () => null }));
jest.mock('@wordpress/notices', () => {
  const { createReduxStore, register } = require('@wordpress/data');
  const add = (status) => (text, options) => {
    mockNotices.push({ status, text, ...options });
    return { type: 'NOOP' };
  };
  const store = createReduxStore('core/notices', {
    reducer: (state = {}) => state,
    actions: { createSuccessNotice: add('success'), createErrorNotice: add('error') },
  });
  register(store);
  return { store };
}, { virtual: true });

import FormsPage from '../FormsPage';

global.IS_REACT_ACT_ENVIRONMENT = true;

const wait = (ms = 0) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
const click = async (el) => { await act(async () => { el.click(); }); await wait(); };

let host;
let root;
let calls;
let counts;
let total;
let statuses;
let offline;

const listCalls = () => calls.filter((c) => c.path.startsWith('/subtleforms/v1/forms?'));
const lastList = () => new URLSearchParams(listCalls().pop().path.split('?')[1]);
const byName = (name, scope = document) =>
  [...scope.querySelectorAll('button, a, [role="menuitem"], [role="menuitemradio"], [role="tab"]')].find((el) =>
    (el.getAttribute('aria-label') || el.textContent).trim().startsWith(name)
  );
const tabs = () => [...host.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent);
const tick = (id) => click(host.querySelector(`input[aria-label="Select row ${id}"]`));

async function mount(hash = '') {
  window.history.replaceState(null, '', `/wp-admin/admin.php?page=subtleforms-forms${hash}`);
  calls = fakeServer((method, path) => {
    if (offline) return { status: 500, body: {} };
    if (path.startsWith('/subtleforms/v1/forms/counts')) return { data: counts };
    if (path.startsWith('/subtleforms/v1/forms?')) {
      const query = new URLSearchParams(path.split('?')[1]);
      const start = (Number(query.get('page')) - 1) * Number(query.get('per_page'));
      const size = Math.max(0, Math.min(Number(query.get('per_page')), total - start));
      const status = query.get('status');
      return {
        data: Array.from({ length: size }, (_, i) => {
          const id = start + i + 1;
          return { id, title: `Form ${id}`, status: status || statuses[id] || 'published', submission_count: 4, unread_count: 1, created_at: '2026-01-01 10:00:00', updated_at: '2026-01-01 10:00:00' };
        }),
        meta: { total },
      };
    }
    if (method === 'DELETE') total -= 1;
    return {};
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(
    <QueryClientProvider client={testClient()}><FormsPage /></QueryClientProvider>
  ));
  await wait();
  await wait();
}

beforeEach(() => {
  counts = { all: 3, published: 2, draft: 1, trash: 0 };
  total = 3;
  statuses = {};
  offline = false;
  mockWidth.value = 1200;
  mockNotices.length = 0;
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/');
});

async function type(text) {
  const box = host.querySelector('input[type="search"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(box, text);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

test('the Archived tab shows only when a form is archived', async () => {
  await mount();
  expect(tabs().join()).not.toContain('Archived');
  act(() => root.unmount());
  counts = { all: 5, published: 2, draft: 1, trash: 4 };
  await mount();
  expect(tabs().find((tab) => tab.startsWith('Archived'))).toContain('2');
});

test('opens the tab, search and page named in the address', async () => {
  total = 130;
  await mount('#tab=draft&s=quote&paged=6');
  const query = lastList();
  expect(query.get('status')).toBe('draft');
  expect(query.get('search')).toBe('quote');
  expect(query.get('page')).toBe('2');
  expect(host.querySelector('.sf-data-table__pagination').textContent).toContain('101 to 120 of 130');
  expect(window.location.hash).toBe('#tab=draft&s=quote&paged=6');
});

test('the page before the first one of a batch opens that page', async () => {
  total = 130;
  await mount('#paged=6');
  await click(host.querySelector('.sf-data-table__pagination [aria-label^="Previous"]'));
  await wait();
  expect(window.location.hash).toBe('#paged=5');
  expect(host.querySelector('.sf-data-table__pagination').textContent).toContain('81 to 100 of 130');
});

test('another tab starts on page 1, clears the ticks and is kept in the address', async () => {
  total = 60;
  await mount('#paged=2');
  await tick(21);
  expect(host.querySelector('.sf-data-table__bulk-actions').textContent).toContain('1 selected');
  await click(byName('Clear selection'));
  await tick(21);
  await click(byName('Clear selection'));
  await click([...host.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent.startsWith('Draft')));
  await wait();
  expect(window.location.hash).toBe('#tab=draft');
  expect(host.querySelector('.sf-data-table__bulk-actions')).toBeNull();
  expect(host.querySelector('.sf-data-table__pagination').textContent).toContain('1 to 20 of 60');
});

test('a page past the end goes to the last page', async () => {
  total = 25;
  await mount('#paged=4');
  await wait();
  expect(host.querySelector('.sf-data-table__pagination').textContent).toContain('21 to 25 of 25');
  expect(window.location.hash).toBe('#paged=2');
});

test('the search waits until typing stops, and clears the ticks', async () => {
  mockWidth.value = 1200;
  await mount();
  const before = listCalls().length;
  await type('q');
  await type('qu');
  await type('quote');
  expect(listCalls()).toHaveLength(before);
  await wait(350);
  expect(listCalls()).toHaveLength(before + 1);
  expect(lastList().get('search')).toBe('quote');
  expect(window.location.hash).toBe('#s=quote');
});

test('a search without a match can be cleared or widened to every form', async () => {
  total = 0;
  await mount('#tab=published&s=wedding');
  expect(host.textContent).toContain('No published forms match "wedding"');
  await click(byName('Search all forms'));
  expect(lastList().get('status')).toBeNull();
  await click(byName('Clear search'));
  expect(lastList().get('search')).toBeNull();
});

test('the status menu changes one form and refreshes the counts', async () => {
  await mount();
  const countCalls = () => calls.filter((c) => c.path.startsWith('/subtleforms/v1/forms/counts')).length;
  const before = countCalls();
  await click(byName('Published. Change the status of Form 2'));
  const draft = byName('Draft', document.querySelector('[role="menu"]'));
  expect(draft.textContent).toContain('Hidden on your site.');
  await click(draft);
  await wait();
  const put = calls.find((c) => c.path === '/subtleforms/v1/forms/2' && c.method !== 'GET');
  expect(put).toBeTruthy();
  expect(countCalls()).toBeGreaterThan(before);
  expect(mockNotices.pop().text).toBe('Status updated');
});

test('what the server did not save goes back, also when the refresh fails', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await mount();
  offline = true;
  await click(byName('Published. Change the status of Form 2'));
  await click(byName('Draft', document.querySelector('[role="menu"]')));
  await wait(20);
  expect(mockNotices.pop().text).toBe('Failed to update status');
  expect(byName('Published. Change the status of Form 2')).toBeTruthy();

  await tick(1);
  await click(byName('Move to Trash', host.querySelector('.sf-data-table__bulk-actions')));
  await click(byName('Move to Trash', document.querySelector('[role="dialog"]')));
  await wait(20);
  expect([...host.querySelectorAll('.sf-form-name__title')].map((el) => el.textContent)).toEqual(['Form 1', 'Form 2', 'Form 3']);
  console.error.mockRestore();
});

test('a move to the Trash can be undone', async () => {
  await mount();
  await tick(1);
  await tick(3);
  await click(byName('Move to Trash', host.querySelector('.sf-data-table__bulk-actions')));
  await click(byName('Move to Trash', document.querySelector('[role="dialog"]')));
  await wait();
  const notice = mockNotices.pop();
  expect(notice.text).toBe('2 forms moved to the Trash');
  await act(async () => notice.actions[0].onClick());
  await wait();
  expect(calls.filter((c) => c.path.endsWith('/restore')).map((c) => c.path)).toEqual([
    '/subtleforms/v1/forms/1/restore',
    '/subtleforms/v1/forms/3/restore',
  ]);
});

test('a page whose forms all go to the Trash shows the next forms', async () => {
  total = 130;
  await mount('#paged=5');
  await click(host.querySelector('thead input[type="checkbox"]'));
  await click(byName('Move to Trash', host.querySelector('.sf-data-table__bulk-actions')));
  await click(byName('Move to Trash', document.querySelector('[role="dialog"]')));
  await wait(50);
  expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(20);
  expect(window.location.hash).toBe('#paged=5');
  expect(host.querySelector('.sf-data-table__pagination').textContent).toContain('81 to 100 of 110');
});

test('on a narrow list the boxes appear after Select forms', async () => {
  mockWidth.value = 360;
  await mount();
  expect(host.querySelector('table')).toBeNull();
  expect(host.querySelector('input[type="checkbox"]')).toBeNull();
  await click(byName('Select forms'));
  await tick(2);
  expect(host.querySelector('.sf-data-table__bulk-actions').textContent).toContain('1 selected');
  // The tabs stay; the search row makes room for the actions.
  expect(tabs().length).toBeGreaterThan(0);
  expect(host.querySelector('input[type="search"]')).toBeNull();
});

test('the narrow list says it is sorted by Created, and sorting keeps the rows on screen', async () => {
  mockWidth.value = 360;
  await mount();
  const select = host.querySelector('select[aria-label="Sort by"]');
  expect(select.selectedOptions[0].textContent).toBe('Created');
  const button = byName('Descending, switch to ascending');
  button.focus();
  await act(async () => { button.click(); });
  expect(document.activeElement).toBe(button);
  await wait();
  expect(lastList().get('order')).toBe('asc');
});

const choose = (label, value) => act(async () => {
  const field = [...host.querySelectorAll('label')].find((el) => el.textContent.trim() === label);
  const select = document.getElementById(field.htmlFor);
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
});

test('a filter asks the server, starts on page 1, clears the ticks and is kept in the address', async () => {
  total = 60;
  await mount('#paged=2');
  await tick(21);
  await click(byName('Clear selection'));
  await click(byName('Filters'));
  await choose('Type', 'multi-step');
  await choose('Entries', 'new');
  await choose('Updated', '7days');
  await wait();
  const query = lastList();
  expect([query.get('type'), query.get('entries'), query.get('updated'), query.get('page')]).toEqual(['multi-step', 'new', '7days', '1']);
  expect(window.location.hash).toBe('#type=multi-step&entries=new&updated=7days');
  await click(byName('Clear all filters'));
  await wait();
  expect(lastList().has('type')).toBe(false);
  expect(window.location.hash).toBe('');
});

test('filters in the address are used, shown while the panel is closed, and can be removed', async () => {
  await mount('#type=conversational&entries=bogus');
  expect(lastList().get('type')).toBe('conversational');
  expect(lastList().has('entries')).toBe(false);
  expect(host.querySelector('.sf-active-filters').textContent).toContain('Type: Conversational');
  await click(byName('Remove filter: Type'));
  await wait();
  expect(lastList().has('type')).toBe(false);
  expect(host.querySelector('.sf-active-filters')).toBeNull();
});

test('no match for the filters says so and offers to clear them', async () => {
  total = 0;
  await mount('#entries=none');
  expect(host.textContent).toContain('No forms match these filters');
  expect(host.textContent).not.toContain('Make your first form');
  expect(byName('New form', host.querySelector('.sf-forms-list'))).toBeUndefined();
});
