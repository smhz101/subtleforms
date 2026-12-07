import { useId } from '@wordpress/element';
import clsx from 'clsx';

/**
 * A choice shown as cards. Each card wraps a native radio, so arrow keys and
 * screen readers work as they do for any radio group. `options` are
 * `{ value, label, description, disabled, badge }`.
 */
export default function RadioCards({ label, options = [], value, onChange, columns = 3, name, className }) {
  const auto = useId();
  const group = name || `sf-radio-cards-${auto}`;
  return (
    <fieldset className={clsx('sf-radio-cards', className)} style={{ '--sf-radio-cards-columns': columns }}>
      {label && <legend className='sf-radio-cards__legend'>{label}</legend>}
      <div className='sf-radio-cards__grid'>
        {options.map((option) => (
          <label
            key={option.value}
            className={clsx('sf-radio-cards__card', {
              'is-selected': option.value === value,
              'is-disabled': option.disabled,
            })}>
            <input
              className='sf-radio-cards__input'
              type='radio'
              name={group}
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange?.(option.value)}
            />
            <span className='sf-radio-cards__label'>{option.label}</span>
            {option.badge && <span className='sf-radio-cards__badge'>{option.badge}</span>}
            {option.description && <span className='sf-radio-cards__description'>{option.description}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
