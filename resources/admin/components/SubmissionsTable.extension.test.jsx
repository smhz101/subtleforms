/**
 * Add-on badges and columns in the submissions list (#235).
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
import { apiClient } from '../data';
import SubmissionsTable from './SubmissionsTable';
import { registerSlotItem } from '../../shared/extend';
import { withExtVisible, extColumns } from '../utils/submissionExtColumns';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const row = (id) => ({ addons: { 'subtleforms-pro': { paid: id } }, id, form_id: 1, form_title: 'Contact', status: 'none', is_read: 0, starred: 0, created_at: '2026-10-01 10:00:00', payload: {} });
const list = (total = 2) => ({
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


const Badge = ({ submission }) => <b className='t-badge'>paid {submission.addons['subtleforms-pro'].paid}</b>;
const Cell = ({ submission }) => <i className='t-cell'>amount {submission.id}</i>;
const Broken = () => {
  throw new Error('boom');
};

beforeEach(() => {
  apiGet.mockReset();
  apiGet.mockResolvedValue(list());
  jest.spyOn(console, 'error').mockImplementation(() => {});
  window.__subtleformsExtend.slots = {};
  setWidth(1200);
});
// jsdom has no layout: the table reads its own width to pick table or compact rows.
const setWidth = (w) =>
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width: w, height: 0, top: 0, left: 0, right: w, bottom: 0 });
afterEach(() => jest.restoreAllMocks());

describe('submissions list extension points (#235)', () => {
  const perRow = (selector) => Array.from(host.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.querySelectorAll(selector)).map((n) => n.textContent));

  test('badge slot renders once per row in the status cell, with the row submission', async () => {
    registerSlotItem('submissions.row.badges', 'pro', { component: Badge });
    render({ showFormColumn: true });
    await flush();
    expect(perRow('.sf-sub-status .t-badge')).toEqual([['paid 1'], ['paid 2']]);
    expect(perRow('.t-badge')).toEqual([['paid 1'], ['paid 2']]);
  });

  test('badge slot renders once per row in the compact row', async () => {
    registerSlotItem('submissions.row.badges', 'pro', { component: Badge });
    setWidth(300);
    render({ showFormColumn: true });
    await flush();
    const rows = Array.from(host.querySelectorAll('.sf-sub-compact'));
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => Array.from(r.querySelectorAll('.t-badge')).map((n) => n.textContent))).toEqual([['paid 1'], ['paid 2']]);
  });

  test('with Status hidden the badge follows the submitter, once per row', async () => {
    registerSlotItem('submissions.row.badges', 'pro', { component: Badge });
    render({ showFormColumn: true, visibleColumns: ['id', 'number', 'form_title', 'created_at', 'actions'] });
    await flush();
    expect(host.querySelector('.sf-sub-status')).toBeNull();
    expect(perRow('.sf-sub-entry .t-badge')).toEqual([['paid 1'], ['paid 2']]);
    expect(perRow('.t-badge')).toEqual([['paid 1'], ['paid 2']]);
    const entry = host.querySelector('.sf-sub-entry');
    expect(entry.querySelector('.sf-sub-entry__text').nextElementSibling.querySelector('.t-badge')).toBeTruthy();
  });

  test('column slot adds a header with the title and a cell per row', async () => {
    registerSlotItem('submissions.columns', 'pay', { component: Cell, title: 'Payment', order: 5 });
    render({ showFormColumn: true });
    await flush();
    expect(Array.from(host.querySelectorAll('th')).map((n) => n.textContent)).toContain('Payment');
    expect(host.querySelectorAll('.t-cell')).toHaveLength(2);
    expect(host.querySelector('.t-cell').textContent).toBe('amount 1');
  });

  test('a column is hidden when its key is not in the visible list', async () => {
    registerSlotItem('submissions.columns', 'pay', { component: Cell, title: 'Payment' });
    render({ showFormColumn: true, visibleColumns: ['id', 'status'] });
    await flush();
    expect(host.querySelectorAll('.t-cell')).toHaveLength(0);
  });

  test('picker keys: the add-on column is listed by title; a saved list without it still shows it; unticked hides it', () => {
    registerSlotItem('submissions.columns', 'pay', { component: Cell, title: 'Payment' });
    expect(extColumns().map((c) => [c.key, c.title])).toEqual([['ext:pay', 'Payment']]);
    expect(withExtVisible(['id', 'status'], [])).toEqual(['id', 'status', 'ext:pay']);
    expect(withExtVisible(['id', 'status', 'ext:pay'], ['ext:pay'])).toEqual(['id', 'status']);
  });

  test('a throwing badge or column item does not break the table', async () => {
    registerSlotItem('submissions.row.badges', 'bad', { component: Broken });
    registerSlotItem('submissions.columns', 'bad', { component: Broken, title: 'Bad' });
    render({ showFormColumn: true });
    await flush();
    expect(host.querySelectorAll('tbody tr').length).toBeGreaterThanOrEqual(2);
    expect(host.textContent).toContain('Contact');
  });
});
