import { useRef, useId } from '@wordpress/element';
import { isRTL } from '@wordpress/i18n';

/**
 * A short row of joined options, one picked. A radio group: Left and Right
 * (mirrored in RTL), Home and End move and pick. While `disabled`, the options
 * keep the focus but do nothing.
 */
export default function SegmentedChoice({ label, value, options, onChange, disabled = false }) {
  const refs = useRef([]);
  const labelId = useId();
  const selected = options.findIndex((o) => o.value === value);
  const active = selected < 0 ? 0 : selected;

  const move = (index) => {
    const next = (index + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  const onKeyDown = (event, index) => {
    if (disabled) return;
    const step = isRTL() ? -1 : 1;
    const keys = {
      ArrowRight: () => move(index + step),
      ArrowLeft: () => move(index - step),
      ArrowDown: () => move(index + 1),
      ArrowUp: () => move(index - 1),
      Home: () => move(0),
      End: () => move(options.length - 1),
    };
    if (keys[event.key]) {
      event.preventDefault();
      keys[event.key]();
    }
  };

  return (
    <div className='sf-segmented-field'>
      <span className='sf-field__label' id={labelId}>
        {label}
      </span>
      <div className='sf-segmented' role='radiogroup' aria-labelledby={labelId}>
        {options.map((option, index) => (
          <button
            key={option.value}
            ref={(el) => (refs.current[index] = el)}
            type='button'
            aria-disabled={disabled || undefined}
            role='radio'
            aria-checked={index === selected}
            tabIndex={index === active ? 0 : -1}
            className='sf-segmented__option'
            onClick={() => !disabled && onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
