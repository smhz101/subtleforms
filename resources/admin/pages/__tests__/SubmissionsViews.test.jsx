/**
 * Add-ons add a tab after Trash on the Submissions screen (slot
 * submissions.views, 2.14.0). Choosing it draws the add-on's component.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { testClient } from '../../../../tests/js/queryWrapper';

let mockParams = new URLSearchParams();
const mockTable = { props: {} };
const mockSet = jest.fn((fn) => { mockParams = fn(mockParams); });
jest.mock('../SubmissionsPage.scss', () => ({}));
jest.mock('react-router-dom', () => ({
  useNavigate: () => () => {},
  useSearchParams: () => [mockParams, mockSet],
}));
jest.mock('../../components/AdminShell', () => ({
  __esModule: true,
  default: ({ children, actionBarLeft, actionBarRight, actions }) => <div><div>{ actions }</div><div>{ actionBarLeft }</div><div className='bar-right'>{ actionBarRight }</div>{ children }</div>,
}));
jest.mock('../../components/SubmissionsTable', () => ({
  __esModule: true,
  default: require('react').forwardRef((props) => {
    mockTable.props = props;
    return <div className='list-probe' />;
  }),
  ALL_COLUMNS: [],
  DEFAULT_VISIBLE: [],
  COLUMN_LABELS: {},
}));
jest.mock('../../hooks/useRealTimeUpdates', () => () => ({ counts: {}, adjustCounts: () => {} }));
jest.mock('../../utils/api', () => ({ apiPost: jest.fn() }));
jest.mock('../../data/apiClient', () => ({ apiClient: { get: jest.fn(async () => ({})) } }));

import { screen, fireEvent } from '@testing-library/dom';
import { apiClient } from '../../data/apiClient';
import { registerSlotItem } from '../../../shared/extend';
import SubmissionsPage from '../SubmissionsPage';

global.IS_REACT_ACT_ENVIRONMENT = true;
window.HTMLElement.prototype.scrollIntoView = jest.fn();

async function mount() {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<QueryClientProvider client={testClient()}><SubmissionsPage /></QueryClientProvider>);
  });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return { host, root };
}

afterEach(() => {
  jest.useRealTimers();
  apiClient.get.mockImplementation(async () => ({}));
  delete window.__subtleformsExtend.slots['submissions.views'];
  document.body.innerHTML = '';
  mockParams = new URLSearchParams();
});

test('without an add-on there is no extra tab', async () => {
  const { host } = await mount();
  expect(host.querySelectorAll('[role="tab"]')).toHaveLength(7);
  expect(host.querySelector('.list-probe')).not.toBeNull();
});

test('a view tab follows Trash with its count and opens its component', async () => {
  registerSlotItem('submissions.views', 'unfinished', {
    label: 'Unfinished',
    count: 4,
    component: () => <div className='view-probe'>Unfinished list</div>,
  });
  const { host } = await mount();
  const tabs = [...host.querySelectorAll('[role="tab"]')];
  expect(tabs).toHaveLength(8);
  expect(tabs[7].textContent).toBe('Unfinished4');
  expect(tabs[6].textContent).toMatch(/Trash/);
  await act(async () => { tabs[7].click(); });
  expect(mockParams.get('view')).toBe('unfinished');
});

test('view=<id> in the address draws the component instead of the list', async () => {
  registerSlotItem('submissions.views', 'unfinished', {
    label: 'Unfinished',
    component: () => <div className='view-probe'>Unfinished list</div>,
  });
  mockParams = new URLSearchParams('view=unfinished');
  const { host } = await mount();
  expect(host.querySelector('.view-probe').textContent).toBe('Unfinished list');
  expect(host.querySelector('.list-probe')).toBeNull();
  expect(host.querySelector('[role="tab"][aria-selected="true"]').textContent).toBe('Unfinished');
});

test('the list toolbar and Export CSV are shown on the list and hidden on a view', async () => {
  registerSlotItem('submissions.views', 'unfinished', { label: 'Unfinished', component: () => <div /> });
  let { host } = await mount();
  expect(host.textContent).toMatch(/Export CSV/);
  expect(host.querySelector('.sf-submissions-actions')).not.toBeNull();
  document.body.innerHTML = '';
  mockParams = new URLSearchParams('view=unfinished');
  ({ host } = await mount());
  expect(host.textContent).not.toMatch(/Export CSV/);
  expect(host.querySelector('.sf-submissions-actions')).toBeNull();
  expect(host.querySelector('input[type="search"]')).toBeNull();
});

test('a crashing view does not take the screen down', async () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  registerSlotItem('submissions.views', 'bad', { label: 'Bad', component: () => { throw new Error('boom'); } });
  mockParams = new URLSearchParams('view=bad');
  const { host } = await mount();
  expect(host.querySelectorAll('[role="tab"]')).toHaveLength(8);
  spy.mockRestore();
});

describe('filters', () => {
  const tableProps = () => mockTable.props;
  const clearAll = () => screen.getByRole('button', { name: 'Clear all filters' });

  async function pickForm() {
    const input = screen.getByRole('combobox', { name: 'Form' });
    await act(async () => {
      fireEvent.focus(input);
      fireEvent.click(input);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: /Contact/ }));
    });
  }

  test('Clear all filters resets all four filters and removes search, range and tab from the address', async () => {
    apiClient.get.mockImplementation(async (path) => (path === '/forms/titles' ? [{ id: 4, title: 'Contact' }] : {}));
    mockParams = new URLSearchParams('search=abc&range=7days&tab=unread&keep=1');
    await mount();
    expect(tableProps().searchTerm).toBe('abc');
    expect(tableProps().dateRange).toBe('7days');
    expect(tableProps().statusFilter).toBe('unread');

    await pickForm();
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Result'), { target: { value: 'failed' } });
    });
    jest.useFakeTimers();
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Search responses'), { target: { value: 'john' } });
    });
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    expect(tableProps().formId).toBe(4);
    expect(tableProps().processingStatus).toBe('failed');
    expect(tableProps().fieldValue).toBe('john');

    await act(async () => {
      clearAll().click();
    });
    expect(tableProps().formId).toBeUndefined();
    expect(tableProps().dateRange).toBe('all');
    expect(tableProps().processingStatus).toBe('');
    expect(tableProps().fieldValue).toBe('');
    expect(tableProps().searchTerm).toBe('');
    expect(tableProps().statusFilter).toBe('all');
    expect(mockParams.has('search')).toBe(false);
    expect(mockParams.has('range')).toBe(false);
    expect(mockParams.has('tab')).toBe(false);
    expect(mockParams.get('keep')).toBe('1');
    expect(screen.queryByRole('button', { name: 'Clear all filters' })).toBeNull();
  });

  test('a pending debounce does not bring the search or the field value back', async () => {
    await mount();
    jest.useFakeTimers();
    await act(async () => {
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'late' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Search responses'), { target: { value: 'typed' } });
    });
    await act(async () => {
      clearAll().click();
    });
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(tableProps().searchTerm).toBe('');
    expect(tableProps().fieldValue).toBe('');
    expect(screen.getByRole('searchbox').value).toBe('');
  });

  test('active filters are shown when the filter bar is closed, and one can be removed', async () => {
    mockParams = new URLSearchParams('tab=read');
    const { host } = await mount();
    expect(host.querySelector('.sf-active-filters')).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Result'), { target: { value: 'failed' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    });
    expect(host.querySelector('.sf-kit-filter-bar')).toBeNull();
    const group = screen.getByRole('group', { name: 'Active filters' });
    expect(group.textContent).toContain('Result: Failed');
    await act(async () => {
      screen.getByRole('button', { name: 'Remove filter: Result' }).click();
    });
    expect(tableProps().processingStatus).toBe('');
    expect(screen.queryByRole('group', { name: 'Active filters' })).toBeNull();
  });
});

test('a tab alone does not put the dot on Filters', async () => {
  mockParams = new URLSearchParams('tab=trash');
  const { host } = await mount();
  expect(host.querySelector('.sf-filter-dot')).toBeNull();
});
