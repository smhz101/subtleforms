import clsx from 'clsx';
import { SelectControl } from '../controls';

/**
 * A toolbar row of inline label and select pairs, for the top of a card that
 * lists rows (Settings > Logs). Labels stay visible and tied to their select.
 * The row wraps on a narrow screen.
 *
 * @param {Object}   props
 * @param {Array}    props.filters   `{ id, label, value, options: [{ label, value }], onChange( value ) }`.
 * @param {*}        props.children  Extra controls after the selects.
 * @param {string}   props.className Extra class.
 */
export default function FilterBar({ filters = [], children, className }) {
  return (
    <div className={clsx('sf-kit-filter-bar', className)}>
      {filters.map(({ id, label, value, options, onChange }) => (
        <SelectControl
          key={id || label}
          className='sf-kit-filter-bar__field'
          label={label}
          labelPosition='side'
          size='compact'
          value={value}
          options={options}
          onChange={onChange}
          __nextHasNoMarginBottom
        />
      ))}
      {children}
    </div>
  );
}
