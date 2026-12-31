import { DropdownMenu, MenuGroup, MenuItem } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import Icon from '../Icon';
import './row-menu.scss';

/**
 * The "More actions" menu of one row. The menu opens over the page, so a
 * scrolling list does not cut it off, and focus returns to its button. A click
 * inside never opens the row itself.
 *
 * @param {Object}  props
 * @param {Array}   props.items   `{ key, label, icon, onClick, isDestructive, disabled }`. Falsy items are skipped.
 * @param {string}  [props.label] Accessible name of the button. Name the row in it.
 * @param {boolean} [props.busy]  The button waits (an action of this row is being prepared).
 */
export default function RowMenu({ items = [], label = __('More actions', 'subtleforms'), busy = false }) {
  const shown = items.filter(Boolean);
  if (!shown.length) {
    return null;
  }
  return (
    // The wrapper only stops the row's own click; the button inside is the control.
    <span className='sf-row-menu' onClick={(event) => event.stopPropagation()}>
      <DropdownMenu
        icon={<Icon.Ellipsis size={16} />}
        label={label}
        toggleProps={{ size: 'small', className: 'sf-row-menu__toggle', isBusy: busy, disabled: busy, accessibleWhenDisabled: true }}
        popoverProps={{ placement: 'bottom-end', className: 'sf-row-menu__popover' }}>
        {({ onClose }) => (
          <MenuGroup>
            {shown.map(({ key, label: text, icon, onClick, isDestructive = false, disabled = false }) => (
              <MenuItem
                key={key}
                icon={icon}
                iconPosition='left'
                isDestructive={isDestructive}
                disabled={disabled}
                onClick={() => {
                  onClose();
                  onClick?.();
                }}>
                {text}
              </MenuItem>
            ))}
          </MenuGroup>
        )}
      </DropdownMenu>
    </span>
  );
}
