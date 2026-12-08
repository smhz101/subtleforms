import { useId, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';
import { Button } from '../../../ui/controls';
import Icon from '../../../ui/Icon';
import ConnectionSteps from '../ConnectionSteps';
import './screen.scss';

/**
 * A "How to connect" guide: one row (bulb, title, Show steps or Hide steps on
 * the right), and the numbered steps below it once opened. It is a card of its
 * own by default; `embedded` draws the same row and steps inside another card
 * (the Connection card), with a line around it instead of a card.
 *
 * Public: add-ons reach it as `window.SubtleFormsExtend.GuideCard`.
 *
 * @param {Object}  props
 * @param {string}  props.title       Row title.
 * @param {boolean} props.defaultOpen Whether the steps start open.
 * @param {boolean} props.embedded    Draw inside another card.
 * @param {*}       props.link        Optional node next to the toggle (for example a link to the service).
 * The rest (`intro`, `steps`, `note`) goes to ConnectionSteps.
 */
export default function GuideCard({ title, defaultOpen = false, embedded = false, link = null, id, ...guide }) {
  const auto = useId();
  const base = id || `sf-guide-${auto}`;
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={clsx('sf-guide', embedded ? 'sf-guide--embedded' : 'sf-card', { 'is-open': open })} aria-labelledby={`${base}-title`}>
      <header className='sf-guide__head'>
        <Icon.Lightbulb size={16} aria-hidden='true' className='sf-guide__bulb' />
        <h3 className='sf-guide__title' id={`${base}-title`}>
          {title}
        </h3>
        <div className='sf-guide__actions'>
          {link}
          <Button
            variant='tertiary'
            className='sf-guide__toggle'
            aria-expanded={open}
            aria-controls={`${base}-panel`}
            onClick={() => setOpen((value) => !value)}>
            {open ? __('Hide steps', 'subtleforms') : __('Show steps', 'subtleforms')}
          </Button>
        </div>
      </header>
      <div id={`${base}-panel`} className='sf-guide__body' hidden={!open}>
        <ConnectionSteps id={base} collapsible={false} {...guide} />
      </div>
    </section>
  );
}
