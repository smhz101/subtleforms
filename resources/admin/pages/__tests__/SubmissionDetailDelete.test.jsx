/**
 * Move to Trash and Delete permanently from an opened entry: when it asks
 * first and what the confirm says.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';

jest.mock('../SubmissionDetailPage.scss', () => ({}));
jest.mock('../../components/AdminShell', () => {
  const Shell = ({ children }) => <div>{ children }</div>;
  Shell.displayName = 'AdminShellMock';
  return Shell;
});
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../../data', () => ({
  apiClient: { get: jest.fn(), put: jest.fn(), delete: jest.fn() },
  useSettings: () => ({ data: {} }),
}));
jest.mock('../../utils/deleteNotices', () => ({ fetchDeleteNotices: jest.fn() }));

import { apiClient } from '../../data';
import { fetchDeleteNotices } from '../../utils/deleteNotices';
import SubmissionDetailPage from '../SubmissionDetailPage';

global.IS_REACT_ACT_ENVIRONMENT = true;

const PAID = 'This entry has a payment of $50.00.';
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const click = async (el) => {
  await act(async () => { el.click(); });
  await flush();
};
const onBack = jest.fn();
let root;
let host;

const show = (id) => act(async () => { root.render(<SubmissionDetailPage submissionId={ id } onBack={ onBack } />); });

async function mount(status) {
  apiClient.delete.mockReset().mockResolvedValue({});
  onBack.mockReset();
  fetchDeleteNotices.mockReset().mockResolvedValue([]);
  apiClient.get.mockImplementation((path) => {
    if (path.endsWith('/logs')) return Promise.resolve([]);
    if (path.includes('/adjacent')) return Promise.resolve({ next: null, prev: null });
    const id = Number(path.match(/submissions\/(\d+)/)[1]);
    return Promise.resolve({ data: { id, form_id: 3, form_title: 'Shop', status, is_read: 1, starred: 0, created_at: '2026-01-01 10:00:00', meta: {}, payload: { name: 'Ada' } } });
  });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await show(7);
  await flush();
}
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
});

const dialog = () => document.querySelector('.subtleforms-confirm-modal');
const choose = async (label) => {
  await click(host.querySelector('.components-dropdown-menu__toggle'));
  await click([...document.querySelectorAll('[role="menuitem"]')].find((i) => i.textContent.trim() === label));
};
const press = (label) => click([...dialog().querySelectorAll('button')].find((b) => b.textContent === label));

test('with nothing to warn about the entry moves to the Trash at once', async () => {
  await mount('completed');
  await choose('Move to Trash');
  expect(fetchDeleteNotices).toHaveBeenCalledWith({ type: 'move_to_trash', ids: [7] });
  expect(dialog()).toBeNull();
  expect(apiClient.delete.mock.calls).toEqual([['/submissions/7']]);
  expect(onBack).toHaveBeenCalled();
});

test('with a warning it asks first and moves only when confirmed', async () => {
  await mount('completed');
  fetchDeleteNotices.mockResolvedValue([PAID]);
  await choose('Move to Trash');
  expect(dialog().textContent).toContain('Move this entry to the Trash?');
  expect(dialog().textContent).toContain(PAID);
  await press('Cancel');
  expect(dialog()).toBeNull();
  expect(apiClient.delete).not.toHaveBeenCalled();
  await choose('Move to Trash');
  await press('Move to Trash');
  expect(apiClient.delete.mock.calls).toEqual([['/submissions/7']]);
});

test('deleting for good always asks and shows the warnings', async () => {
  await mount('trash');
  fetchDeleteNotices.mockResolvedValue([PAID]);
  await choose('Delete permanently');
  expect(fetchDeleteNotices).toHaveBeenCalledWith({ type: 'entries', ids: [7] });
  expect(dialog().textContent).toContain('This cannot be undone.');
  expect(dialog().textContent).toContain(PAID);
  expect(apiClient.delete).not.toHaveBeenCalled();
  await press('Delete permanently');
  expect(apiClient.delete.mock.calls).toEqual([['/submissions/7?force=1']]);
});

test('an answer that comes after another entry was opened does nothing', async () => {
  await mount('completed');
  let answer;
  fetchDeleteNotices.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  await choose('Move to Trash');
  await show(8);
  await flush();
  await act(async () => { answer([]); });
  await flush();
  expect(dialog()).toBeNull();
  expect(apiClient.delete).not.toHaveBeenCalled();
});
