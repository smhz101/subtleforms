import { __, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';
import { Skeleton } from '../loading';

const SKELETON_ROWS = 5;

/**
 * A plain read-only table: caption, column headers, optional clickable rows.
 *
 * @param {Object}   props
 * @param {Array}    props.columns    `{ key, label, width, render(row), align }`.
 * @param {Array}    props.rows       Row objects.
 * @param {string}   props.rowKey     Key of the row id, or a function.
 * @param {boolean}  props.loading    Show skeleton rows.
 * @param {*}        props.empty      Node for the empty state.
 * @param {Function} props.onRowClick Called with the row on click, Enter or Space.
 * @param {string}   props.caption    Table caption (visually hidden).
 * @param {*}        props.toolbar    Node above the table.
 */
export default function DataTable({ columns = [], rows = [], rowKey = 'id', loading = false, empty = null, onRowClick, caption, toolbar }) {
  const keyOf = typeof rowKey === 'function' ? rowKey : (row) => row[rowKey];
  const cellText = (column, row) => {
    const value = column.render ? column.render(row) : row[column.key];
    return typeof value === 'string' || typeof value === 'number' ? String(value) : String(row[column.key] ?? '');
  };
  const onKey = (event, row) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick(row);
    }
  };
  return (
    <div className='sf-data-table-kit'>
      {toolbar ? <div className='sf-data-table-kit__toolbar'>{toolbar}</div> : null}
      <div className='sf-data-table-kit__scroll'>
        <table className='sf-data-table-kit__table'>
          {caption ? <caption className='screen-reader-text'>{caption}</caption> : null}
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key} scope='col' style={{ width: column.width, textAlign: column.align }}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody aria-busy={loading || undefined}>
            {loading &&
              Array.from({ length: SKELETON_ROWS }).map((_, index) => (
                <tr key={index} className='sf-data-table-kit__skeleton-row'>
                  {columns.map((column) => (
                    <td key={column.key}>
                      <Skeleton width='80%' height='14px' />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={columns.length || 1} className='sf-data-table-kit__empty'>
                  {empty}
                </td>
              </tr>
            )}
            {!loading &&
              rows.map((row) => {
                const clickable = typeof onRowClick === 'function';
                const label = columns
                  .slice(0, 2)
                  .map((column) => cellText(column, row))
                  .filter(Boolean)
                  .join(', ');
                return (
                  <tr
                    key={keyOf(row)}
                    className={clsx({ 'is-clickable': clickable })}
                    tabIndex={clickable ? 0 : undefined}
                    aria-label={clickable ? sprintf(/* translators: %s: the first cells of the row */ __('Open %s', 'subtleforms'), label) : undefined}
                    onClick={clickable ? () => onRowClick(row) : undefined}
                    onKeyDown={clickable ? (event) => onKey(event, row) : undefined}>
                    {columns.map((column) => (
                      <td key={column.key} style={{ textAlign: column.align }}>
                        {column.render ? column.render(row) : row[column.key]}
                      </td>
                    ))}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
