/**
 * Promise-based confirmation and notice dialogs (UX2-10).
 *
 * Every "Are you sure?" and every error notice in the admin uses the same
 * ConfirmModal, instead of the browser's window.confirm and window.alert.
 * The helpers work from event handlers and hooks alike:
 *
 *   if ( ! ( await confirmDialog( { message, confirmText, destructive: true } ) ) ) return;
 *   await noticeDialog( { message } );
 */

import { __ } from '@wordpress/i18n';
import { openConfirm } from '../ui/modals/useConfirm';

/**
 * Ask before an action. Resolves true when the user confirms.
 *
 * @param {Object}  args
 * @param {string}  args.message     The question.
 * @param {string[]} [args.notices]  Extra plain-text paragraphs after the question.
 * @param {string}  [args.title]     Dialog title.
 * @param {string}  [args.confirmText] Primary button label.
 * @param {string}  [args.cancelText]  Cancel button label.
 * @param {boolean} [args.destructive] Red primary button.
 * @return {Promise<boolean>}
 */
export function confirmDialog({ message, notices, title, confirmText, cancelText, destructive = false }) {
  return openConfirm({
    title: title || __('Are you sure?', 'subtleforms'),
    message,
    notices,
    confirmLabel: confirmText || __('Continue', 'subtleforms'),
    cancelLabel: cancelText || __('Cancel', 'subtleforms'),
    destructive,
  });
}

/**
 * Tell the user something that needs acknowledging (replaces window.alert).
 *
 * @param {Object} args
 * @param {string} args.message Message.
 * @param {string} [args.title] Title.
 * @return {Promise<void>}
 */
export function noticeDialog({ message, title }) {
  return openConfirm({
    title: title || __('Something went wrong', 'subtleforms'),
    message,
    confirmLabel: __('OK', 'subtleforms'),
    showCancel: false,
  }).then(() => undefined);
}
