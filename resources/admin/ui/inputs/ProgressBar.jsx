import { useId } from '@wordpress/element';
import clsx from 'clsx';

/**
 * A native progress bar with a visible label line above it, announced as status.
 * The status element is always rendered; without `max` it is empty and the bar is
 * not mounted, so keep this mounted while idle and the first message is announced.
 */
export default function ProgressBar({ value, max, label, className }) {
  const id = useId();
  return (
    <div className={clsx('sf-progress', className)}>
      <p className='sf-progress__label' id={id} role='status'>
        {label}
      </p>
      {max != null && <progress className='sf-progress__bar' value={value} max={max} aria-labelledby={id} />}
    </div>
  );
}
