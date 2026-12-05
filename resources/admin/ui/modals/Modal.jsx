import { Modal as WpModal } from '@wordpress/components';
import clsx from 'clsx';
import './Modal.scss';

/**
 * The SubtleForms modal: a thin wrapper around the WordPress Modal.
 *
 * @param {Object}   props
 * @param {string}   [props.size]      small (400px), medium (560px, default) or large (800px).
 * @param {string}   [props.className] Extra class names.
 * @param {Function} props.onRequestClose Called for Escape, the close button and a click outside.
 */
export default function Modal({ size = 'medium', className, children, ...props }) {
  return (
    <WpModal {...props} className={clsx('sf-modal', `sf-modal--${size}`, className)}>
      <div className='subtleforms-admin'>{children}</div>
    </WpModal>
  );
}
