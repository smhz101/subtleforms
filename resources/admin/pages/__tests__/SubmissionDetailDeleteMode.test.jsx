/**
 * The Delete behaviour setting reaches the entry detail through the real
 * settings query (#343). Only the network is faked.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { testClient } from '../../../../tests/js/queryWrapper';
import { fakeServer, settingsAnswer } from '../../../../tests/js/fakeServer';

jest.mock('../SubmissionDetailPage.scss', () => ({}));
jest.mock('../../components/AdminShell', () => {
  const Shell = ({ children, actions }) => <div><div className='actions'>{ actions }</div>{ children }</div>;
  Shell.displayName = 'AdminShellMock';
  return Shell;
});
jest.mock('react-router-dom', () => ({ useNavigate: () => () => {} }));

import SubmissionDetailPage from '../SubmissionDetailPage';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const entry = (status) => ({
  id: 7, form_id: 3, status, is_read: 1, starred: 0,
  created_at: '2026-01-01 10:00:00', payload: { name: 'Ada' }, meta: {},
});

let host;
let root;
let calls;
let onEntryUpdated;

async function mount(behavior, status = 'completed') {
  calls = fakeServer((method, path) => {
    if (path.startsWith('/subtleforms/v1/settings')) return settingsAnswer({ delete_behavior: behavior });
    if (path.endsWith('/logs')) return { data: [] };
    if (path.includes('/adjacent')) return { data: { next: null, prev: null } };
    if (method === 'DELETE') return { data: { deleted: true } };
    if (path.startsWith('/subtleforms/v1/submissions/7')) return { data: entry(status) };
    return {};
  });
  onEntryUpdated = jest.fn();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(
    <QueryClientProvider client={ testClient() }>
      <SubmissionDetailPage submissionId={ 7 } formId={ 3 } onBack={ () => {} } onEntryUpdated={ onEntryUpdated } />
    </QueryClientProvider>
  ));
  await flush();
  await flush();
}
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = '';
});

const button = (label) => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent).trim() === label);
const click = (el) => act(async () => { el.click(); await new Promise((r) => setTimeout(r, 0)); });
// The delete action is in the More menu.
const openMore = () => click(button('More actions'));
const dialog = () => document.querySelector('[role="dialog"]');
const deletes = () => calls.filter((c) => c.method === 'DELETE');

describe('Hard delete behaviour on the entry detail (#343)', () => {
  test('the button asks first and Cancel sends nothing', async () => {
    await mount('hard');
    await openMore();
    expect(button('Move to Trash')).toBeFalsy();
    await click(button('Delete permanently'));
    expect(dialog()).toBeTruthy();
    expect(dialog().textContent).toContain('cannot be undone');
    expect(deletes()).toHaveLength(0);
    await click([...dialog().querySelectorAll('button')].find((b) => b.textContent === 'Cancel'));
    expect(dialog()).toBeFalsy();
    expect(deletes()).toHaveLength(0);
    expect(onEntryUpdated).not.toHaveBeenCalled();
  });

  test('confirming sends one DELETE and removes the entry from the list', async () => {
    await mount('hard');
    await openMore();
    await click(button('Delete permanently'));
    await click([...dialog().querySelectorAll('button')].find((b) => b.textContent === 'Delete permanently'));
    await flush();
    expect(deletes()).toHaveLength(1);
    expect(onEntryUpdated).toHaveBeenCalledTimes(1);
    expect(onEntryUpdated.mock.calls[0][0].id).toBe(7);
    expect(onEntryUpdated.mock.calls[0][1]).toBeNull();
  });
});

describe('Soft delete behaviour on the entry detail (#343)', () => {
  test('the button moves to the Trash at once', async () => {
    await mount('soft');
    await openMore();
    expect(button('Delete permanently')).toBeFalsy();
    await click(button('Move to Trash'));
    await flush();
    expect(dialog()).toBeFalsy();
    expect(deletes()).toHaveLength(1);
    expect(onEntryUpdated.mock.calls[0][1].status).toBe('trash');
  });

  test('an entry already in the Trash asks first', async () => {
    await mount('soft', 'trash');
    await openMore();
    expect(button('Move to Trash')).toBeFalsy();
    await click(button('Delete permanently'));
    expect(dialog()).toBeTruthy();
    expect(deletes()).toHaveLength(0);
  });
});
