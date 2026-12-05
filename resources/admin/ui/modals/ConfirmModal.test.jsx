jest.mock('./ConfirmModal.scss', () => ({}));
jest.mock('./Modal.scss', () => ({}));
import { act } from 'react';
import { createRoot } from '@wordpress/element';
import { screen, fireEvent, waitFor } from '@testing-library/dom';
import ConfirmModal from './ConfirmModal';
import { openConfirm } from './useConfirm';

global.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;
const mount = async (props) => {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(<ConfirmModal title='Delete entries' message='Delete 3 entries?' {...props} />));
};
afterEach(async () => {
  if (root) await act(async () => root.unmount());
  root = null;
  document.body.innerHTML = '';
});
const click = (name) => act(async () => fireEvent.click(screen.getByRole('button', { name })));

describe('ConfirmModal', () => {
  test('shows the message with default labels and calls onConfirm', async () => {
    const onConfirm = jest.fn();
    await mount({ onConfirm, onCancel: jest.fn() });
    expect(screen.getByText('Delete 3 entries?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    await click('Confirm');
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('Cancel calls onCancel', async () => {
    const onCancel = jest.fn();
    await mount({ onConfirm: jest.fn(), onCancel });
    await click('Cancel');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('Escape and the close button count as cancel', async () => {
    const onCancel = jest.fn();
    await mount({ onConfirm: jest.fn(), onCancel });
    await act(async () => {
      fireEvent.keyDown(document.querySelector('.components-modal__frame'), { key: 'Escape', code: 'Escape', keyCode: 27 });
    });
    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
    await click('Close');
    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(2));
  });

  test('is busy and disabled while onConfirm is pending', async () => {
    let finish;
    await mount({ onConfirm: () => new Promise((r) => (finish = r)), onCancel: jest.fn() });
    await click('Confirm');
    const confirmButton = screen.getByRole('button', { name: 'Confirm' });
    expect(confirmButton.disabled).toBe(true);
    expect(confirmButton.className).toContain('is-busy');
    expect(screen.getByRole('button', { name: 'Cancel' }).disabled).toBe(true);
    await act(async () => finish());
    expect(screen.getByRole('button', { name: 'Confirm' }).disabled).toBe(false);
  });

  test('keeps the modal open and shows the error when onConfirm rejects', async () => {
    const onCancel = jest.fn();
    await mount({ onConfirm: () => Promise.reject(new Error('Server said no')), onCancel });
    await click('Confirm');
    expect(screen.getByRole('alert').textContent).toBe('Server said no');
    expect(screen.getByText('Delete 3 entries?')).toBeTruthy();
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('destructive makes the confirm button red', async () => {
    await mount({ onConfirm: jest.fn(), destructive: true, confirmLabel: 'Delete' });
    expect(screen.getByRole('button', { name: 'Delete' }).className).toContain('is-destructive');
  });
});

describe('useConfirm', () => {
  test('resolves true when confirmed', async () => {
    let result;
    await act(async () => {
      result = openConfirm({ title: 'T', message: 'Sure?' });
    });
    await click('Confirm');
    await expect(result).resolves.toBe(true);
    expect(document.querySelector('.subtleforms-dialog-host')).toBeNull();
  });

  test('resolves false when cancelled', async () => {
    let result;
    await act(async () => {
      result = openConfirm({ title: 'T', message: 'Sure?', cancelLabel: 'No' });
    });
    await click('No');
    await expect(result).resolves.toBe(false);
  });
});
