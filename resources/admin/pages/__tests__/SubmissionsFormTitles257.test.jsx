/**
 * Opening Submissions does not load the forms list; the form names load once,
 * in one light request, when the filter bar opens (#257).
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { testClient } from '../../../../tests/js/queryWrapper';

jest.mock('../SubmissionsPage.scss', () => ({}));
jest.mock('react-router-dom', () => ({
  useNavigate: () => () => {},
  useSearchParams: () => [new URLSearchParams(), () => {}],
}));
jest.mock('../../components/AdminShell', () => ({
  __esModule: true,
  default: ({ children, actionBarRight }) => <div><div>{ actionBarRight }</div>{ children }</div>,
}));
jest.mock('../../components/SubmissionsTable', () => ({
  __esModule: true,
  default: require('react').forwardRef(() => null),
  ALL_COLUMNS: [],
  DEFAULT_VISIBLE: [],
  COLUMN_LABELS: {},
}));
jest.mock('../../hooks/useRealTimeUpdates', () => () => ({ counts: {}, adjustCounts: () => {} }));
jest.mock('../../utils/api', () => ({ apiPost: jest.fn() }));
jest.mock('../../data/apiClient', () => ({ apiClient: { get: jest.fn() } }));

import { apiClient } from '../../data/apiClient';
import SubmissionsPage from '../SubmissionsPage';

global.IS_REACT_ACT_ENVIRONMENT = true;
window.HTMLElement.prototype.scrollIntoView = jest.fn();

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const paths = () => apiClient.get.mock.calls.map((c) => c[0]);

describe('Submissions form names (#257)', () => {
  let host;
  let root;
  beforeEach(async () => {
    apiClient.get.mockReset();
    apiClient.get.mockImplementation((path) =>
      Promise.resolve(path === '/forms/titles' ? [{ id: 5, title: 'Contact us', status: 'published' }] : {})
    );
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => {
      root.render(<QueryClientProvider client={testClient()}><SubmissionsPage /></QueryClientProvider>);
    });
    await flush();
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  test('opening the screen requests no forms list and no titles', () => {
    expect(paths().filter((p) => p.startsWith('/forms'))).toEqual([]);
  });

  test('opening the filter makes one titles request and lists the form', async () => {
    const filters = [...host.querySelectorAll('button')].find((b) => /Filters/.test(b.textContent));
    await act(async () => { filters.click(); });
    await flush();
    expect(paths().filter((p) => p.startsWith('/forms'))).toEqual(['/forms/titles']);
    expect(host.querySelector('.sf-form-filter')).not.toBeNull();
  });
});
