/**
 * What the Export CSV button asks the table (#327): the count of matching
 * entries, and whether the table has loaded and shows no rows.
 */
import { createRoot, createRef } from '@wordpress/element';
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
const tableRef = createRef();
const render = (props) => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<SubmissionsTable ref={tableRef} {...props} />));
};
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = '';
});

beforeEach(() => {
  apiGet.mockReset();
});

describe('export asks the table (#327)', () => {
  test('an empty list that has loaded is empty and knows its count', async () => {
    apiGet.mockResolvedValue({ ok: true, status: 200, headers: { get: () => '0' }, body: { data: [], meta: { total: 0 } } });
    render({ statusFilter: 'spam' });
    expect(tableRef.current.isEmpty()).toBe(false);
    expect(tableRef.current.matchCount()).toBeNull();
    await flush();
    expect(tableRef.current.isEmpty()).toBe(true);
    expect(tableRef.current.matchCount()).toBe(0);
  });

  test('a list with rows is not empty', async () => {
    apiGet.mockResolvedValue(list(2));
    render({});
    await flush();
    expect(tableRef.current.isEmpty()).toBe(false);
    expect(tableRef.current.matchCount()).toBe(2);
  });

  test('a list that failed to load is not called empty', async () => {
    apiGet.mockRejectedValue(new Error('boom'));
    render({});
    await flush();
    expect(tableRef.current.isEmpty()).toBe(false);
    expect(tableRef.current.matchCount()).toBeNull();
  });
});
