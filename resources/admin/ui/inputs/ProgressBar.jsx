import { useId } from '@wordpress/element';
import clsx from 'clsx';

/** A native progress bar with a visible label line above it, announced as status. */
export default function ProgressBar({ value, max, label, className }) {
  const id = useId();
  return (
    <div className={clsx('sf-progress', className)}>
      <p className='sf-progress__label' id={id} role='status'>
        {label}
      </p>
      <progress className='sf-progress__bar' value={value} max={max} aria-labelledby={id} />
    </div>
  );
}
