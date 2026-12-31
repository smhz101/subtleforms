import clsx from 'clsx';
import { __, sprintf } from '@wordpress/i18n';
import { Button, ComboboxControl, SelectControl, TextControl } from '../controls';
import Icon from '../Icon';

/** A select with search. Clearing it gives an empty value. */
const SearchSelect = ({ onChange, ...props }) => <ComboboxControl {...props} onChange={(next) => onChange(next ?? '')} />;

const FIELDS = { select: SelectControl, combobox: SearchSelect, text: TextControl };

/**
 * The filters of a list. Labels stay visible and tied to their field, and the
 * row wraps on a narrow screen.
 *
 * `inline` (default) puts each label beside its select, for the top of a card
 * (Settings > Logs). `stacked` puts the label above the field on a quiet strip,
 * for a list with more filters (Submissions).
 *
 * @param {Object}   props
 * @param {Array}    props.filters      `{ id, label, value, onChange( value ), type, options, placeholder, width, className }`. `type` is `select` (default), `combobox` (a select with search) or `text`; `options` is `[{ label, value }]`.
 * @param {string}   [props.layout]     `inline` or `stacked`.
 * @param {Function} [props.onClear]    Shows "Clear all filters". Leave it out while nothing is filtered.
 * @param {string}   [props.clearLabel]
 * @param {*}        props.children     Extra controls after the filters.
 * @param {string}   props.className    Extra class.
 */
export default function FilterBar({
  filters = [],
  layout = 'inline',
  onClear,
  clearLabel = __('Clear all filters', 'subtleforms'),
  children,
  className,
}) {
  const stacked = layout === 'stacked';
  return (
    <div className={clsx('sf-kit-filter-bar', { 'sf-kit-filter-bar--stacked': stacked }, className)}>
      {filters.map(({ id, type = 'select', width, className: fieldClass, ...field }) => {
        const Field = FIELDS[type] || FIELDS.select;
        const control = (
          <Field
            key={id || field.label}
            {...field}
            className={clsx('sf-kit-filter-bar__field', fieldClass)}
            {...(stacked || type !== 'select' ? {} : { labelPosition: 'side', size: 'compact' })}
            __nextHasNoMarginBottom
          />
        );
        if (!stacked) {
          return control;
        }
        return (
          <div key={id || field.label} className='sf-kit-filter-bar__cell' style={{ width }}>
            {control}
          </div>
        );
      })}
      {children}
      {onClear && (
        <Button variant='tertiary' className='sf-kit-filter-bar__clear' onClick={onClear}>
          {clearLabel}
        </Button>
      )}
    </div>
  );
}

/**
 * The filters in use, each with a button that removes it. For a list whose
 * filter bar is closed, so a filtered list never looks like the whole list.
 *
 * @param {Object}   props
 * @param {Array}    props.items       `{ key, label, value, onRemove }`.
 * @param {Function} [props.onClear]   Shows "Clear all filters" after the items.
 */
export function ActiveFilters({ items = [], onClear }) {
  if (!items.length) {
    return null;
  }
  return (
    <div className='sf-active-filters' role='group' aria-label={__('Active filters', 'subtleforms')}>
      {items.map(({ key, label, value, onRemove }) => (
        <span key={key} className='sf-active-filters__item'>
          <span className='sf-active-filters__text'>
            {sprintf(
              /* translators: 1: filter name, 2: chosen value */
              __('%1$s: %2$s', 'subtleforms'),
              label,
              value
            )}
          </span>
          <button
            type='button'
            className='sf-active-filters__remove'
            aria-label={sprintf(
              /* translators: %s: filter name */
              __('Remove filter: %s', 'subtleforms'),
              label
            )}
            onClick={onRemove}>
            <Icon.Close size={14} aria-hidden='true' />
          </button>
        </span>
      ))}
      {onClear && (
        <Button variant='link' className='sf-active-filters__clear' onClick={onClear}>
          {__('Clear all filters', 'subtleforms')}
        </Button>
      )}
    </div>
  );
}
