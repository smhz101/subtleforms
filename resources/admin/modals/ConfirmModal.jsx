import { Modal, Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import './ConfirmModal.scss';

/**
 * Standardized confirmation modal with flat UI design.
 *
 * @param {Object} props
 * @param {boolean} props.isOpen - Whether modal is open
 * @param {Function} props.onClose - Close handler
 * @param {string} props.title - Modal title
 * @param {string} props.message - Confirmation message
 * @param {string[]} [props.notices] - Extra plain-text paragraphs shown after the message
 * @param {Function} props.onConfirm - Primary action handler
 * @param {string} props.confirmText - Primary button text
 * @param {string} props.confirmVariant - Button variant: 'primary' | 'destructive'
 * @param {Function} props.onSecondary - Optional secondary action
 * @param {string} props.secondaryText - Optional secondary button text
 * @param {string} props.cancelText - Cancel button text
 * @param {boolean} props.isLoading - Loading state for primary button
 * @param {boolean} props.showCancel - Show the cancel button (false for a notice with one button)
 */
export default function ConfirmModal({
  isOpen,
  onClose,
  title,
  message,
  notices = [],
  onConfirm,
  confirmText = __('Confirm', 'subtleforms'),
  confirmVariant = 'primary',
  onSecondary,
  secondaryText,
  cancelText = __('Cancel', 'subtleforms'),
  isLoading = false,
  showCancel = true,
}) {
  if (!isOpen) return null;

  return (
    <Modal
      title={title}
      onRequestClose={onClose}
      className='subtleforms-confirm-modal'
      shouldCloseOnClickOutside={!isLoading}
      shouldCloseOnEsc={!isLoading}>
      <div className='subtleforms-admin'>
        <p className='sf-confirm-modal__message'>{message}</p>
        {notices.map((notice, index) => (
          <p key={index} className='sf-confirm-modal__message'>
            {notice}
          </p>
        ))}

        <div className='sf-confirm-modal__actions'>
          {onSecondary && secondaryText && (
            <Button
              variant='secondary'
              onClick={onSecondary}
              disabled={isLoading}
              isDestructive={confirmVariant === 'primary'}
              className='sf-confirm-modal__button'>
              {secondaryText}
            </Button>
          )}

          {showCancel && (
            <Button
              variant='tertiary'
              onClick={onClose}
              disabled={isLoading}
              className='sf-confirm-modal__button'>
              {cancelText}
            </Button>
          )}

          <Button
            variant={confirmVariant === 'destructive' ? 'primary' : 'primary'}
            onClick={onConfirm}
            disabled={isLoading}
            isDestructive={confirmVariant === 'destructive'}
            className='sf-confirm-modal__button'>
            {isLoading ? __('Processing...', 'subtleforms') : confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
