import { createElement, createRoot } from '@wordpress/element';
import ConfirmModal from './ConfirmModal';

/**
 * Open a ConfirmModal outside the React tree and resolve true (confirmed) or
 * false (cancelled). The options are the ConfirmModal props; an onConfirm that
 * returns a promise keeps the modal open until it settles.
 *
 * @param {Object} options ConfirmModal props.
 * @return {Promise<boolean>}
 */
export function openConfirm(options = {}) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.className = 'subtleforms-dialog-host';
    document.body.appendChild(host);

    const root = createRoot(host);
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      root.unmount();
      host.remove();
      resolve(value);
    };

    root.render(
      createElement(ConfirmModal, {
        ...options,
        onConfirm: async () => {
          await options.onConfirm?.();
          finish(true);
        },
        onCancel: () => {
          options.onCancel?.();
          finish(false);
        },
      })
    );
  });
}

/**
 * `const ask = useConfirm(); if ( await ask( { title, message, destructive: true } ) ) { ... }`
 *
 * @return {Function} ask( options ) => Promise<boolean>
 */
export default function useConfirm() {
  return openConfirm;
}
