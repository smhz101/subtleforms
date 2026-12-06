import { useState, useId } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';

/** A card closed by default; the header is a button with a chevron. */
export default function AdvancedCard({ title = __('Advanced', 'subtleforms'), children, defaultOpen = false, className }) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className={clsx('sf-card', 'sf-card--advanced', { 'is-open': open }, className)}>
      <h3 className='sf-card__title sf-card__title--toggle'>
        <button
          type='button'
          className='sf-card__toggle'
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen(!open)}>
          <span>{title}</span>
          <svg className='sf-card__chevron' width='20' height='20' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
            <path d='M6.5 9.5 12 15l5.5-5.5' fill='none' stroke='currentColor' strokeWidth='2' />
          </svg>
        </button>
      </h3>
      <div className='sf-card__body' id={bodyId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
