import { __, sprintf } from '@wordpress/i18n';
import { AnswerRow } from './AnswerList';
import './entry.scss';

/**
 * Answers of a conversational form: numbered questions, each answer under its
 * question.
 *
 * @param {Object} props
 * @param {Array}  props.groups   `[ { key, title, rows } ]`; numbers run on across groups.
 * @param {number} props.answered How many questions have an answer.
 */
export default function QuestionAnswers({ groups = [], answered = 0 }) {
  let number = 0;
  return (
    <div className='sf-answers sf-answers--questions'>
      <header className='sf-answers__head'>
        <h2 className='sf-panel__title'>{__('Questions and answers', 'subtleforms')}</h2>
        <span className='sf-answers__aside'>
          {sprintf(
            /* translators: %d: number of answered questions */
            __('%d answered', 'subtleforms'),
            answered
          )}
        </span>
      </header>
      {groups
        .filter((group) => group.rows.length > 0)
        .map((group) => (
          <div className='sf-answers__group' key={group.key}>
            {group.title && <h3 className='sf-answers__heading'>{group.title}</h3>}
            <dl className='sf-answers__list'>
              {group.rows.map((row) => {
                number += 1;
                return (
                  <AnswerRow
                    key={row.key}
                    className='sf-answers__question'
                    row={{
                      ...row,
                      label: (
                        <>
                          <span className='sf-answers__number' aria-hidden='true'>{number}</span>
                          <span>{row.label}</span>
                        </>
                      ),
                    }}
                  />
                );
              })}
            </dl>
          </div>
        ))}
    </div>
  );
}
