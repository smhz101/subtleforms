import { __, sprintf } from '@wordpress/i18n';
import { AnswerGroups } from './AnswerList';
import './entry.scss';

/**
 * Answers of a multi-step form, one numbered block per step.
 *
 * @param {Object} props
 * @param {Array}  props.steps    `[ { key, title, rows } ]`.
 * @param {Array}  [props.before] Groups above the first step.
 * @param {Array}  [props.after]  Groups below the last step.
 */
export default function StepAnswers({ steps = [], before = [], after = [] }) {
  return (
    <div className='sf-answers'>
      <AnswerGroups groups={before} />
      {steps.map((step, index) => (
        <section className='sf-answers__step' key={step.key}>
          <header className='sf-answers__step-head'>
            <span className='sf-answers__number' aria-hidden='true'>{index + 1}</span>
            <h3 className='sf-answers__heading'>{step.title}</h3>
            <span className='sf-answers__aside'>
              {sprintf(
                /* translators: 1: step number, 2: number of steps */
                __('Step %1$d of %2$d', 'subtleforms'),
                index + 1,
                steps.length
              )}
            </span>
          </header>
          <div className='sf-answers__indent'>
            {step.rows.length > 0 ? (
              <AnswerGroups groups={[{ key: step.key, rows: step.rows }]} />
            ) : (
              <p className='sf-answers__none'>{__('Nothing was answered in this step.', 'subtleforms')}</p>
            )}
          </div>
        </section>
      ))}
      <AnswerGroups groups={after} />
    </div>
  );
}
