import clsx from 'clsx';

/**
 * A dot and a label. `tone`: neutral, info, success, warning, danger.
 * `narrow` gives it a fixed width so a column of badges lines up.
 */
export default function StatusBadge({ tone = 'neutral', narrow = false, children }) {
  return (
    <span className={clsx('sf-status-badge', `sf-status-badge--${tone}`, { 'sf-status-badge--narrow': narrow })}>
      <span className='sf-status-badge__dot' aria-hidden='true' />
      {children}
    </span>
  );
}
