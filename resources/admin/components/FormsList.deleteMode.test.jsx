/**
 * The Delete behaviour setting reaches the Forms list through the real
 * settings query (#343). Only the network is faked: `GET /settings` answers
 * with the envelope the server sends.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { testClient } from '../../../tests/js/queryWrapper';
import { fakeServer, settingsAnswer } from '../../../tests/js/fakeServer';

jest.mock('./FormsList.scss', () => ({}));
jest.mock('./DataTable.scss', () => ({}));
jest.mock('@wordpress/notices', () => {
  const { createReduxStore, register } = require('@wordpress/data');
  const store = createReduxStore('core/notices', {
    reducer: (state = {}) => state,
    actions: { createSuccessNotice: () => ({ type: 'NOOP' }), createErrorNotice: () => ({ type: 'NOOP' }) },
  });
  register(store);
  return { store };
}, { virtual: true });

import FormsList from './FormsList';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
const form = (id) => ({ id, title: `Form ${id}`, status: 'published', submission_count: 0, created_at: '2026-10-01 10:00:00', updated_at: '2026-10-01 10:00:00', schema: {} });

let host;
let root;
let calls;

async function mount(behavior) {
  calls = fakeServer((method, path) => {
    if (path.startsWith('/subtleforms/v1/settings')) return settingsAnswer({ delete_behavior: behavior });
    if (path.startsWith('/subtleforms/v1/forms?')) return { data: [form(1), form(2)], meta: { total: 2 } };
    if (path.startsWith('/subtleforms/v1/delete-notices')) return { data: { notices: [] } };
    return {};
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(
    <QueryClientProvider client={testClient()}><FormsList /></QueryClientProvider>
  ));
  await flush();
  await flush();
}
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = '';
});

const click = (el) => act(async () => { el.click(); await new Promise((resolve) => setTimeout(resolve, 0)); });
const dialog = () => document.querySelector('[role="dialog"]');
const button = (scope, label) => [...scope.querySelectorAll('button, [role="menuitem"]')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim() === label);
const formDeletes = () => calls.filter((c) => c.method === 'DELETE');

async function openRowDelete(label) {
  const more = host.querySelector('tr button[title="More actions"]');
  await click(more);
  await flush();
  const item = button(document.body, label);
  expect(item).toBeTruthy();
  await click(item);
  await flush();
}

describe('Forms list delete behaviour (#343)', () => {
  test('Hard: the single form dialog warns that it is permanent', async () => {
    await mount('hard');
    await openRowDelete('Delete permanently');
    expect(dialog().textContent).toContain('permanently delete this form');
    expect(dialog().textContent).toContain('cannot be undone');
    expect(button(dialog(), 'Delete permanently')).toBeTruthy();
    expect(button(dialog(), 'Move to Trash')).toBeFalsy();
    expect(formDeletes()).toHaveLength(0);
    await click(button(dialog(), 'Delete permanently'));
    await flush();
    expect(formDeletes().map((c) => c.path)).toEqual(['/subtleforms/v1/forms/1?force=1']);
  });

  test('Soft: the single form dialog uses the Trash wording', async () => {
    await mount('soft');
    await openRowDelete('Move to Trash');
    expect(dialog().textContent).toContain('Move this form to the Trash');
    expect(dialog().textContent).not.toContain('cannot be undone');
    expect(button(dialog(), 'Move to Trash')).toBeTruthy();
    expect(button(dialog(), 'Delete permanently')).toBeFalsy();
    expect(formDeletes()).toHaveLength(0);
    await click(button(dialog(), 'Move to Trash'));
    await flush();
    expect(formDeletes().map((c) => c.path)).toEqual(['/subtleforms/v1/forms/1?move_to_trash=1']);
  });

  test.each([
    ['hard', 'Delete 1 form permanently', '?force=1'],
    ['soft', 'Move 1 form to the Trash', '?move_to_trash=1'],
  ])('%s: the bulk dialog and request match', async (behavior, wording, query) => {
    await mount(behavior);
    await click(host.querySelector('input[aria-label="Select row 1"]'));
    const bulk = host.querySelector('.sf-data-table__bulk-actions');
    await click(button(bulk, behavior === 'hard' ? 'Delete permanently' : 'Move to Trash'));
    await flush();
    expect(dialog().textContent).toContain(wording);
    expect(formDeletes()).toHaveLength(0);
    await click(button(dialog(), behavior === 'hard' ? 'Delete permanently' : 'Move to Trash'));
    await flush();
    expect(formDeletes().map((c) => c.path)).toEqual([`/subtleforms/v1/forms/1${query}`]);
  });
});
