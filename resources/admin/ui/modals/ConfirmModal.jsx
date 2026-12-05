import { useState } from '@wordpress/element';
import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import Modal from './Modal';
import './ConfirmModal.scss';

/**
 * Ask before an action. The caller renders it while the question is open and
 * removes it from onConfirm or onCancel.
 *
 * @param {Object}   props
 * @param {string}   props.title
 * @param {*}        props.message        String or node.
 * @param {string}   [props.confirmLabel] Default "Confirm".
 * @param {string}   [props.cancelLabel]  Default "Cancel".
 * @param {boolean}  [props.destructive]  Red confirm button.
 * @param {Function} props.onConfirm      May return a promise: while it is pending the buttons are disabled and the confirm button is busy; when it rejects the modal stays open and shows the error message.
 * @param {Function} props.onCancel       Called for Cancel, Escape and the close button.
 * @param {string[]} [props.notices]      Extra plain-text paragraphs after the message.
 * @param {Function} [props.onSecondary]  A third action, with secondaryLabel.
 * @param {string}   [props.secondaryLabel]
 * @param {boolean}  [props.showCancel]   False for a notice with one button.
 */
export default function ConfirmModal({
  title,
  message,
  notices = [],
  confirmLabel = __('Confirm', 'subtleforms'),
  cancelLabel = __('Cancel', 'subtleforms'),
  destructive = false,
  onConfirm,
  onCancel,
  onSecondary,
  secondaryLabel,
  showCancel = true,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setError('');
    setBusy(true);
    try {
      await onConfirm?.();
    } catch (e) {
      setError(e?.message || __('That did not work. Please try again.', 'subtleforms'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      size='small'
      title={title}
      className='subtleforms-confirm-modal'
      onRequestClose={() => !busy && onCancel?.()}
      shouldCloseOnClickOutside={!busy}
      shouldCloseOnEsc={!busy}>
      <div className='sf-confirm-modal__message'>{message}</div>
      {notices.map((notice, index) => (
        <p key={index} className='sf-confirm-modal__message'>
          {notice}
        </p>
      ))}
      {error && (
        <p role='alert' className='sf-confirm-modal__error'>
          {error}
        </p>
      )}
      <div className='sf-confirm-modal__actions'>
        {onSecondary && secondaryLabel && (
          <Button
            variant='secondary'
            onClick={onSecondary}
            disabled={busy}
            isDestructive={!destructive}
            className='sf-confirm-modal__button'>
            {secondaryLabel}
          </Button>
        )}
        {showCancel && (
          <Button variant='tertiary' onClick={() => onCancel?.()} disabled={busy} className='sf-confirm-modal__button'>
            {cancelLabel}
          </Button>
        )}
        <Button
          variant='primary'
          onClick={confirm}
          isBusy={busy}
          disabled={busy}
          isDestructive={destructive}
          className='sf-confirm-modal__button'>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
