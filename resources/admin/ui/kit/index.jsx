/**
 * Admin UI kit (2.15.0).
 *
 * The building blocks of the Submissions list, exported once so the list and
 * add-on views (Unfinished entries, Surveys results) render the same markup
 * and CSS. Add-ons read them from `window.SubtleFormsExtend.ui` (see ./expose).
 */
import { useMemo } from '@wordpress/element';
import { SearchControl } from '@wordpress/components';
import { Button, SelectControl } from '../controls';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';
import ListDataTable, { BulkBar, FullPagination } from '../../components/DataTable';
import IconAction from '../../components/IconAction';
import ActionBar from '../../components/ActionBar';
import Icon from '../Icon';
import { timeAgo, siteDateTitle } from '../../utils/formatDate';

export { BulkBar, IconAction };
export { default as PageNumbers } from '../../components/PageNumbers';
export * from '../controls';
export { default as Avatar } from '../../components/Avatar';
export { default as EntryBar } from '../../components/entry/EntryBar';
export { default as EntryHeader } from '../../components/entry/EntryHeader';
export { default as AnswerList } from '../../components/entry/AnswerList';
export { default as StepAnswers } from '../../components/entry/StepAnswers';
export { default as QuestionAnswers } from '../../components/entry/QuestionAnswers';
export { default as ActivitySummary } from '../../components/entry/ActivitySummary';
export { RadioCards, DropZone, ProgressBar } from '../inputs';
export { Card, Field, FieldGrid, SwitchRow, AdvancedCard, DangerZone, InlineNotice, SecretField, SegmentedChoice } from '../settings';
export { SectionTabs, RowMenu } from '../navigation';
export { DataTable, StatusBadge, KeyValueList, CodeBlock, FilterBar, ActiveFilters } from '../data';
export { Modal, ConfirmModal, useConfirm } from '../modals';
export { useNotices } from '../feedback';
export { default as ReviewPrompt } from '../ReviewPrompt';
export { default as useSettingsSave } from '../../pages/settingsSave';

/** The toolbar row under the tabs: `left` and `right` content. */
export const ListToolbar = ActionBar;

/**
 * The table: DataTable inside the list wrapper, with the kit's prop names.
 * `look='list'` is the 2.18.0 design (Submissions): a quiet header, and a footer
 * with page numbers.
 */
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
  look = 'default',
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
        { 'is-compact': compact, 'is-narrow': narrow, 'sf-submissions-table--list': look === 'list' },
        className
      )}>
      {notice}
      <ListDataTable
        {...rest}
        columns={cols}
        data={data}
        compact={compact}
        look={look}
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
      className='sf-search-input'
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      __nextHasNoMarginBottom
      size='compact'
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

/** Title and the meta line under it (the entry panel heading). */
export function PanelHeader({ title, meta }) {
  return (
    <div className='sf-inbox-entry__heading'>
      <h2>{title}</h2>
      {meta ? <p>{meta}</p> : null}
    </div>
  );
}

/**
 * The action bar of the entry panel: close and previous/next on the left, then
 * the action buttons, then a red trash button. `children` are extra nodes at the
 * start of the actions. An action is { key, label, icon, onClick, tone
 * ('danger'), pressed, disabled, busy, variant }.
 */
export function PanelActions({
  onClose,
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
  prevLabel = __('Previous', 'subtleforms'),
  nextLabel = __('Next', 'subtleforms'),
  browseLabel = __('Browse entries', 'subtleforms'),
  actions = [],
  actionsLabel = __('Entry actions', 'subtleforms'),
  onDelete,
  deleteLabel = __('Delete', 'subtleforms'),
  deleteDisabled = false,
  children = null,
}) {
  const browse = onClose || onPrev || onNext;
  return (
    <div className='sf-sub-toolbar'>
      {browse && (
        <div className='sf-sub-toolbar__group' role='group' aria-label={browseLabel}>
          {onClose && (
            <Button
              size='compact'
              icon={<Icon.Close size={16} />}
              label={__('Close', 'subtleforms')}
              showTooltip
              onClick={onClose}
            />
          )}
          {onPrev && (
            <Button
              size='compact'
              icon={<Icon.ChevronLeft size={16} />}
              label={prevLabel}
              showTooltip
              disabled={!canPrev}
              accessibleWhenDisabled
              onClick={onPrev}
            />
          )}
          {onNext && (
            <Button
              size='compact'
              icon={<Icon.ChevronRight size={16} />}
              label={nextLabel}
              showTooltip
              disabled={!canNext}
              accessibleWhenDisabled
              onClick={onNext}
            />
          )}
        </div>
      )}
      <div className='sf-sub-toolbar__group' role='group' aria-label={actionsLabel}>
        {children}
        {actions.map((action, index) => (
          <Button
            key={action.key || index}
            size='compact'
            variant={action.variant}
            isDestructive={action.tone === 'danger'}
            icon={action.icon}
            isPressed={action.pressed}
            aria-pressed={action.pressed}
            disabled={action.disabled}
            isBusy={action.busy}
            onClick={action.onClick}>
            {action.label}
          </Button>
        ))}
        {onDelete && (
          <Button
            size='compact'
            isDestructive
            icon={<Icon.Trash size={16} />}
            label={deleteLabel}
            showTooltip
            disabled={deleteDisabled}
            onClick={onDelete}
          />
        )}
      </div>
    </div>
  );
}

/** Heading bar plus scrolling body of the right-hand entry panel. */
export function EntryShell({ title, meta, actions, children }) {
  return (
    <div className='sf-inbox-entry'>
      <header className='sf-inbox-entry__bar'>
        <PanelHeader title={title} meta={meta} />
        {actions}
      </header>
      <div className='sf-inbox-entry__body'>{children}</div>
    </div>
  );
}

/**
 * The list with the entry panel beside it. With a `title` the panel gets the
 * heading bar (PanelHeader with `meta`, then `toolbar`, a PanelActions; or, when
 * `onClose` or `actions` are set instead, a bar with a close button and those
 * nodes); without a title, `children` draw their own. `position` is right,
 * below or off. `subtitle` is the old name of `meta`.
 */
export function SplitPanel({ open = false, position = 'right', list, title, meta, subtitle, onClose, actions, toolbar, children }) {
  const bar = toolbar || (onClose || actions ? <PanelActions onClose={onClose}>{actions}</PanelActions> : null);
  return (
    <div className={`sf-inbox sf-inbox--${position}${open ? ' is-open' : ''}`}>
      <div className='sf-inbox__list'>{list}</div>
      {position !== 'off' && (
        <aside className='sf-inbox__pane' aria-hidden={!open}>
          {open ? (
            title === undefined ? (
              children
            ) : (
              <EntryShell title={title} meta={meta ?? subtitle} actions={bar}>
                {children}
              </EntryShell>
            )
          ) : null}
        </aside>
      )}
    </div>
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
