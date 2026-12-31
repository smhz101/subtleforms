import clsx from 'clsx';
import './entry.scss';

/**
 * One label and value pair. `after` is drawn under the value, in a wrapper
 * that takes no room when it is empty.
 *
 * @param {Object} props.row `{ key, label, value, after, keyText, empty }`.
 */
export function AnswerRow({ row, className }) {
  return (
    <div className={clsx(className || 'sf-answers__row', row.empty && 'is-empty')}>
      <dt className='sf-answers__label'>
        {row.label}
        {row.keyText && <code className='sf-answers__key'>{row.keyText}</code>}
      </dt>
      <dd className='sf-answers__value'>
        {row.value}
        <div className='sf-answers__after'>{row.after}</div>
      </dd>
    </div>
  );
}

/** Rows under optional headings: `[ { key, title, rows } ]`. */
export function AnswerGroups({ groups = [] }) {
  return groups
    .filter((group) => group.rows.length > 0)
    .map((group) => (
      <div className='sf-answers__group' key={group.key}>
        {group.title && <h3 className='sf-answers__heading'>{group.title}</h3>}
        <dl className='sf-answers__list'>
          {group.rows.map((row) => (
            <AnswerRow key={row.key} row={row} />
          ))}
        </dl>
      </div>
    ));
}

/**
 * The answers of an entry: an optional quoted answer first, then label and
 * value rows.
 *
 * @param {Object} props
 * @param {Object} [props.quote]  A row shown in a soft box, such as a message.
 * @param {Array}  [props.groups] `[ { key, title, rows } ]`.
 */
export default function AnswerList({ quote, groups = [] }) {
  return (
    <div className='sf-answers'>
      {quote && (
        <dl className='sf-answers__list'>
          <AnswerRow row={quote} className='sf-answers__quote' />
        </dl>
      )}
      <AnswerGroups groups={groups} />
    </div>
  );
}
