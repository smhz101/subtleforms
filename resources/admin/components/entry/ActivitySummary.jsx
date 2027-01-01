import { __ } from '@wordpress/i18n';
import Icon from '../../ui/Icon';
import './entry.scss';

const TONE_ICON = { success: 'Check', danger: 'AlertCircle', neutral: 'ArrowRight', info: 'Clock' };

/**
 * A short list of what happened to an entry, one line per step, with a button
 * that opens the full log.
 *
 * @param {Object}   props
 * @param {Array}    props.steps   `[ { key, tone, toneLabel, label, time, timeTitle, note } ]`.
 *                                 `tone`: success, danger, neutral or info.
 * @param {Object}   [props.status] `{ label, cls }`: the pill for the whole entry.
 * @param {boolean}  [props.open]   Whether the log is open.
 * @param {Function} [props.onToggle] Draws the log button when set.
 * @param {Object}   [props.buttonRef] Ref of the log button.
 * @param {string}   [props.logId]  Id of the log the button opens.
 */
export default function ActivitySummary({ steps = [], status, open = false, onToggle, buttonRef, logId }) {
  return (
    <section className='sf-panel sf-activity-summary'>
      <header className='sf-panel__header'>
        <h2 className='sf-panel__title'>{__('What happened next', 'subtleforms')}</h2>
        {status && <span className={`sf-pill sf-pill--dot ${status.cls}`}>{status.label}</span>}
      </header>
      <div className='sf-panel__body'>
        {steps.length > 0 ? (
          <ol className='sf-activity-summary__list'>
            {steps.map((step) => {
              const StepIcon = Icon[TONE_ICON[step.tone]] || Icon.ArrowRight;
              return (
                <li key={step.key} className='sf-activity-summary__step'>
                  <span className={`sf-activity-summary__icon is-${step.tone}`} role='img' aria-label={step.toneLabel}>
                    <StepIcon size={14} aria-hidden='true' />
                  </span>
                  <div>
                    <p className='sf-activity-summary__label'>{step.label}</p>
                    {step.time && <p className='sf-activity-summary__time' title={step.timeTitle}>{step.time}</p>}
                    {step.note && <p className='sf-activity-summary__note'>{step.note}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className='sf-activity-summary__none'>{__('No actions ran for this entry.', 'subtleforms')}</p>
        )}
        {onToggle && (
          <button
            type='button'
            ref={buttonRef}
            className='sf-entry-link'
            aria-expanded={open}
            aria-controls={open ? logId : undefined}
            onClick={onToggle}>
            {open ? __('Close the log', 'subtleforms') : __('Open the log', 'subtleforms')}
          </button>
        )}
      </div>
    </section>
  );
}
