/**
 * Pro #111: add-on notices on the permanent delete confirm.
 */
jest.mock('../ui/modals/ConfirmModal.scss', () => ({}));
jest.mock('./api', () => ({ apiPost: jest.fn() }));
import { act } from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/dom';
import { apiPost } from './api';
import { confirmDialog } from './confirmDialog';
import { fetchDeleteNotices, createNoticesGuard, DELETE_NOTICES_TIMEOUT } from './deleteNotices';

afterEach(() => {
  jest.useRealTimers();
  apiPost.mockReset();
});

async function confirmWith(notices) {
  const box = {};
  await act(async () => {
    box.promise = confirmDialog({ message: 'Delete this form permanently?', notices, confirmText: 'Delete' });
  });
  return box;
}

describe('fetchDeleteNotices', () => {
  test('posts the type and ids and returns the notices', async () => {
    apiPost.mockResolvedValue({ ok: true, body: { data: { notices: ['One payment.', '', 7, 'Two.'] } } });
    await expect(fetchDeleteNotices({ type: 'forms', ids: [4], formId: 9 })).resolves.toEqual(['One payment.', 'Two.']);
    expect(apiPost).toHaveBeenCalledWith('/delete-notices', { type: 'forms', ids: [4], form_id: 9 });
  });

  test('a whole view is asked about with its filters, without ids', async () => {
    apiPost.mockResolvedValue({ ok: true, body: { data: { notices: [] } } });
    await fetchDeleteNotices({ type: 'move_to_trash', match: { form_id: 9, search: 'ada' } });
    expect(apiPost).toHaveBeenCalledWith('/delete-notices', { type: 'move_to_trash', match: true, form_id: 9, search: 'ada' });
  });

  test('a failed call gives no notices', async () => {
    apiPost.mockResolvedValue({ ok: false, status: 500, body: null });
    await expect(fetchDeleteNotices({ type: 'entries', ids: [1] })).resolves.toEqual([]);
    apiPost.mockRejectedValue(new Error('offline'));
    await expect(fetchDeleteNotices({ type: 'entries', ids: [1] })).resolves.toEqual([]);
  });

  test('a slow call gives no notices after 2 seconds', async () => {
    jest.useFakeTimers();
    apiPost.mockReturnValue(new Promise(() => {}));
    const result = fetchDeleteNotices({ type: 'trash' });
    await jest.advanceTimersByTimeAsync(DELETE_NOTICES_TIMEOUT);
    await expect(result).resolves.toEqual([]);
  });
});

describe('confirm with notices', () => {
  test('each notice is its own paragraph after the message, as plain text', async () => {
    const box = await confirmWith(['This form has 2 payments.', '<b>Kept</b> for accounts.']);
    expect(screen.getByText('Delete this form permanently?')).toBeTruthy();
    expect(screen.getByText('This form has 2 payments.').tagName).toBe('P');
    expect(screen.getByText('<b>Kept</b> for accounts.')).toBeTruthy();
    expect(document.querySelector('.subtleforms-dialog-host b')).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    });
    await expect(box.promise).resolves.toBe(true);
    await waitFor(() => expect(document.querySelector('.subtleforms-dialog-host')).toBeNull());
  });

  test('with no notices (failure or timeout) the confirm shows the message alone', async () => {
    const box = await confirmWith([]);
    expect(document.querySelectorAll('.sf-confirm-modal__message')).toHaveLength(1);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    });
    await expect(box.promise).resolves.toBe(false);
    await waitFor(() => expect(document.querySelector('.subtleforms-dialog-host')).toBeNull());
  });
});

describe('overlapping delete-notice requests', () => {
  // The caller pattern used by every screen: take a token, wait, open only if still the latest.
  const ask = async (guard, id, opened) => {
    const token = guard.next();
    await fetchDeleteNotices({ type: 'entries', ids: [id] });
    if (!guard.isLatest(token)) return;
    opened.push(id);
  };

  test('click A then B: the late reply for A cannot open or retarget the confirm', async () => {
    let replyA;
    apiPost
      .mockReturnValueOnce(new Promise((resolve) => { replyA = resolve; }))
      .mockResolvedValueOnce({ ok: true, body: { data: { notices: [] } } });
    const guard = createNoticesGuard();
    const opened = [];
    const a = ask(guard, 1, opened);
    await ask(guard, 2, opened);
    expect(opened).toEqual([2]);
    replyA({ ok: true, body: { data: { notices: [] } } });
    await a;
    expect(opened).toEqual([2]);
  });
});
