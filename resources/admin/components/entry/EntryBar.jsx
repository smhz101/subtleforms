import { __, sprintf } from '@wordpress/i18n';
import { Button } from '../../ui/controls';
import Icon from '../../ui/Icon';
import './entry.scss';

/**
 * The slim bar on top of an entry panel: previous, next, the place in the
 * list, open as a full page and close. A button is drawn when its handler is
 * set.
 *
 * @param {Object}   props
 * @param {Function} [props.onPrev]
 * @param {Function} [props.onNext]
 * @param {boolean}  [props.canPrev]     Default true.
 * @param {boolean}  [props.canNext]     Default true.
 * @param {string}   [props.prevLabel]
 * @param {string}   [props.nextLabel]
 * @param {string}   [props.browseLabel] Accessible name of the button pair.
 * @param {number}   [props.position]    Place of the entry, counted from 1.
 * @param {number}   [props.total]       Number of entries in the list.
 * @param {Function} [props.onOpen]      Opens the entry as a full page.
 * @param {Function} [props.onClose]
 */
export default function EntryBar({
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
  prevLabel = __('Previous', 'subtleforms'),
  nextLabel = __('Next', 'subtleforms'),
  browseLabel = __('Browse entries', 'subtleforms'),
  position = 0,
  total = 0,
  onOpen,
  onClose,
}) {
  const iconButton = (label, icon, onClick, disabled = false) => (
    <Button
      variant='tertiary'
      icon={icon}
      label={label}
      showTooltip
      disabled={disabled}
      accessibleWhenDisabled
      onClick={onClick}
    />
  );
  return (
    <div className='sf-entry-bar'>
      <div className='sf-entry-bar__browse' role='group' aria-label={browseLabel}>
        {onPrev && iconButton(prevLabel, <Icon.ChevronLeft size={18} />, onPrev, !canPrev)}
        {onNext && iconButton(nextLabel, <Icon.ChevronRight size={18} />, onNext, !canNext)}
        {position > 0 && total > 0 && (
          <span className='sf-entry-bar__position'>
            {sprintf(
              /* translators: 1: place of the entry in the list, 2: number of entries */
              __('%1$d of %2$d', 'subtleforms'),
              position,
              total
            )}
          </span>
        )}
      </div>
      <div className='sf-entry-bar__end'>
        {onOpen && iconButton(__('Open full page', 'subtleforms'), <Icon.ExternalLink size={18} />, onOpen)}
        {onClose && iconButton(__('Close', 'subtleforms'), <Icon.Close size={18} />, onClose)}
      </div>
    </div>
  );
}
