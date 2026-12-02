/**
 * Admin UI kit (2.15.0).
 *
 * The building blocks of the Submissions list, exported once so the list and
 * add-on views (Unfinished entries, Surveys results) render the same markup
 * and CSS. Add-ons read them from `window.SubtleFormsExtend.ui` (see ./expose).
 */
import { useMemo } from '@wordpress/element';
import { Button, SelectControl, SearchControl } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';
import DataTable, { BulkBar, FullPagination } from '../../components/DataTable';
import ActionBar from '../../components/ActionBar';
import Icon from '../Icon';
import { timeAgo, siteDateTitle } from '../../utils/formatDate';

export { BulkBar };

/** The toolbar row under the tabs: `left` and `right` content. */
export const ListToolbar = ActionBar;

/** The table: DataTable inside the list wrapper, with the kit's prop names. */
export function ListTable({
  columns = [],
  rows = [],
  rowKey = 'id',
  selected,
  onSelect,
  sort,
  activeRowKey = null,
  rowClassName = null,
  empty,
  footer = null,
  notice = null,
  wrapperRef,
  density,
  narrow = false,
  compact = false,
  className = '',
  children = null,
  ...rest
}) {
  const keyOf = typeof rowKey === 'function' ? rowKey : (row) => row[rowKey];
  const data = useMemo(
    () => (rowKey === 'id' ? rows : rows.map((row) => ({ ...row, id: keyOf(row) }))),
    [rows, rowKey] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const cols = columns.map((column) => ({ ...column, title: column.title ?? column.label }));
  return (
    <div
      ref={wrapperRef}
      className={clsx(
        'sf-submissions-table',
        { [`sf-submissions-table--${density}`]: density === 'comfortable' || density === 'compact' },
        { 'is-compact': compact, 'is-narrow': narrow },
        className
      )}>
      {notice}
      <DataTable
        {...rest}
        columns={cols}
        data={data}
        compact={compact}
        sortBy={sort?.key ?? null}
        sortDirection={sort?.direction ?? 'desc'}
        selectedItems={selected}
        onSelectionChange={onSelect}
        selectable={!!onSelect}
        emptyMessage={empty}
        rowClassName={(row) =>
          [
            activeRowKey !== null && String(row.id) === String(activeRowKey)
              ? 'sf-submissions-table__row--reading'
              : '',
            rowClassName ? rowClassName(row) : '',
          ]
            .join(' ')
            .trim()
        }
      />
      {footer}
      {children}
    </div>
  );
}

/** A select that filters the list. */
export function FilterSelect({ minWidth = 200, ...props }) {
  return <SelectControl {...props} className='sf-filter-control' style={{ minWidth }} />;
}

/** The compact search field of the toolbar. */
export function SearchInput({ value, onChange, placeholder }) {
  return (
    <SearchControl
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      __nextHasNoMarginBottom
      size='compact'
    />
  );
}

/** A square icon button with a tooltip (the gear of Display options). */
export function IconButton({ icon = <Icon.Settings size={16} />, label, onClick, expanded, className = '' }) {
  return (
    <Button
      variant='secondary'
      className={clsx('sf-sub-gear__toggle', className)}
      icon={icon}
      label={label}
      showTooltip
      aria-expanded={expanded}
      onClick={onClick}
    />
  );
}

/** The list footer: range, rows per page, previous, "Page x of y", next. */
export function Pagination({ page = 1, perPage = 20, total = 0, onChange, onPerPage }) {
  return (
    <FullPagination
      currentPage={page}
      totalPages={Math.max(1, Math.ceil(total / perPage))}
      perPage={perPage}
      totalItems={total}
      onPageChange={onChange}
      onPerPageChange={onPerPage}
    />
  );
}

/** Heading bar plus scrolling body of the right-hand entry panel. */
export function EntryShell({ title, subtitle, actions, children }) {
  return (
    <div className='sf-inbox-entry'>
      <header className='sf-inbox-entry__bar'>
        <div className='sf-inbox-entry__heading'>
          <h2>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {actions}
      </header>
      <div className='sf-inbox-entry__body'>{children}</div>
    </div>
  );
}

/**
 * The list with the entry panel beside it. With a `title` the panel gets the
 * heading bar (EntryShell, plus a close button when `onClose` is set); without
 * one, `children` draw their own. `position` is right, below or off.
 */
export function SplitPanel({ open = false, position = 'right', list, title, subtitle, onClose, actions, children }) {
  const bar =
    onClose || actions ? (
      <div className='sf-sub-toolbar'>
        {onClose && (
          <div className='sf-sub-toolbar__group'>
            <Button
              size='compact'
              icon={<Icon.Close size={16} />}
              label={__('Close', 'subtleforms')}
              showTooltip
              onClick={onClose}
            />
          </div>
        )}
        {actions && <div className='sf-sub-toolbar__group'>{actions}</div>}
      </div>
    ) : null;
  return (
    <div className={`sf-inbox sf-inbox--${position}${open ? ' is-open' : ''}`}>
      <div className='sf-inbox__list'>{list}</div>
      {position !== 'off' && (
        <aside className='sf-inbox__pane' aria-hidden={!open}>
          {open ? (
            title === undefined ? (
              children
            ) : (
              <EntryShell title={title} subtitle={subtitle} actions={bar}>
                {children}
              </EntryShell>
            )
          ) : null}
        </aside>
      )}
    </div>
  );
}

/** The initial circle. */
export function Avatar({ name, title }) {
  return (
    <span className='sf-sub-entry__avatar' aria-hidden='true' title={title}>
      {(name || __('Anonymous', 'subtleforms')).trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** A status pill. tone: success, neutral, warning, danger (or info). */
export function StatusChip({ tone = 'neutral', label, className = '', title }) {
  return (
    <span
      className={clsx('sf-pill', 'sf-pill--dot', tone !== 'neutral' && `sf-pill--${tone}`, className)}
      title={title}>
      {label}
    </span>
  );
}

/** "7 hours ago" with the full date in the tooltip. */
export function RelativeTime({ date }) {
  return (
    <time className='sf-sub-time' title={siteDateTitle(date)} dateTime={date}>
      {timeAgo(date)}
    </time>
  );
}

/** Icon, title, text and an optional action. */
export function EmptyState({ title, text, action, icon = <Icon.Inbox size={20} /> }) {
  return (
    <div className='sf-empty'>
      <span className='sf-empty__icon'>{icon}</span>
      <p className='sf-empty__title'>{title}</p>
      {text ? <p className='sf-empty__text'>{text}</p> : null}
      {action ? <div className='sf-empty__actions'>{action}</div> : null}
    </div>
  );
}
