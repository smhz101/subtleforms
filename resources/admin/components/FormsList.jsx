import { useState, useEffect, useRef, useMemo } from '@wordpress/element';
import { Modal, Notice } from '@wordpress/components';
import { useDispatch } from '@wordpress/data';
import { store as noticesStore } from '@wordpress/notices';
import { __, _n, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';
import Icon from '../ui/Icon';
import { ContextualTip } from '../ui';
import { Button, SelectControl } from '../ui/controls';
import { ConfirmModal } from '../ui/modals';
import { ListTable, EmptyState } from '../ui/kit';
import RowMenu from '../ui/navigation/RowMenu';
import { getSlotItems } from '../../shared/extend';
import usePhoneLayout from '../hooks/usePhoneLayout';
import useElementWidth from '../hooks/useElementWidth';
import useFormsRows from '../hooks/useFormsRows';
import { apiPost, apiPut, apiDelete } from '../utils/api';
import { confirmDialog } from '../utils/confirmDialog';
import { fetchDeleteNotices, createNoticesGuard } from '../utils/deleteNotices';
import IconAction from './IconAction';
import ReviewPromptCard from './ReviewPromptCard';
import { formsEmptyState } from './formsEmptyState';
import { NO_FORM_FILTERS, hasFormFilters } from '../utils/formsFilters';
import {
  CopyShortcode,
  FormEntries,
  FormIdentity,
  FormStatus,
  FormTile,
  FormTitle,
  FormUpdated,
  formEditUrl,
  formEntriesUrl,
  statusChoices,
} from './forms/FormCells';
import './SubmissionsTable.scss';
import './ListCard.scss';
import '../pages/SubmissionsPage.scss';
import './FormsList.scss';

/** Columns the View menu can show or hide, in menu order. The form itself always shows. */
export const ALL_FORM_COLUMNS = ['status', 'submission_count', 'performance', 'updated_at', 'id'];
export const DEFAULT_FORM_VISIBLE = ['status', 'submission_count', 'performance', 'updated_at'];
export const FORM_COLUMN_LABELS = {
  status: __('Status', 'subtleforms'),
  id: __('Shortcode', 'subtleforms'),
  submission_count: __('Entries', 'subtleforms'),
  performance: __('Conversion (30 days)', 'subtleforms'),
  updated_at: __('Updated', 'subtleforms'),
};

/** The list draws rows instead of a table below this width of its own. */
const COMPACT_BELOW = 720;
const COMPACT_BELOW_WITH_EXTRA = 880;

// The list opens with the newest form first, which has no column of its own.
const EXTRA_SORTS = [{ key: 'created_at', title: __('Created', 'subtleforms') }];

const snackbar = { type: 'snackbar' };
const shortcodeOf = (form) => `[subtleforms id="${form.id}"]`;
const isTrashed = (form) => form.status === 'trash';

/** Run one request per form, one after the other. Gives the ids that worked. */
async function runEach(ids, request) {
  const saved = [];
  for (const id of ids) {
    const { ok } = await request(id);
    if (ok) saved.push(id);
  }
  return saved;
}

/**
 * The Forms list: the card with the toolbar, the rows and the paging.
 *
 * @param {Object}   props
 * @param {string}   props.searchTerm       Search text, settled.
 * @param {string}   props.statusFilter     Tab: all, published, draft, archived, trash.
 * @param {Object}   props.filters          Chosen filters, see utils/formsFilters.js.
 * @param {string[]} props.visibleColumns   Columns to show.
 * @param {number}   props.initialPage      Page to open first.
 * @param {Function} props.onPage           Called with the page on screen.
 * @param {Function} props.onFormsChanged   Called after any change, to refresh the counts.
 * @param {Function} props.toolbar          ( { compact, selecting, selectMode, onSelectMode } ) => the row above the list.
 * @param {Function} props.onNewForm        Start a new form.
 * @param {Function} props.onImport         Open the import screen.
 * @param {Function} props.onClearSearch    Empty the search box.
 * @param {Function} props.onClearFilters   Remove the filters.
 * @param {*}        props.filterBar        The open filters, or the ones in use, under the toolbar.
 * @param {Function} props.onSearchAll      Search in every form instead of this tab.
 */
export default function FormsList({
  searchTerm = '',
  statusFilter = 'all',
  filters = NO_FORM_FILTERS,
  visibleColumns = DEFAULT_FORM_VISIBLE,
  initialPage = 1,
  onPage,
  onFormsChanged,
  toolbar,
  onNewForm,
  onImport,
  onClearSearch,
  onClearFilters,
  filterBar = null,
  onSearchAll,
}) {
  const inTrash = statusFilter === 'trash';
  const filtered = hasFormFilters(filters);
  const [perPage, setPerPage] = useState(20);
  const [sort, setSort] = useState({ key: 'created_at', direction: 'desc' });
  const [rootRef, rootWidth] = useElementWidth();
  const phone = usePhoneLayout();

  // The page and the ticked rows belong to one view. Another tab, search,
  // filter, sort or page size starts on page 1; all but the last two clear the ticks.
  const listKey = `${statusFilter}|${Object.values(filters).join('|')}|${searchTerm}`;
  const pageKey = `${listKey}|${sort.key}|${sort.direction}|${perPage}`;
  const [pageState, setPageState] = useState({ key: pageKey, page: initialPage });
  const [tickState, setTickState] = useState({ key: listKey, ids: [] });
  const page = pageState.key === pageKey ? pageState.page : 1;
  const selected = tickState.key === listKey ? tickState.ids : [];
  const setPage = (next) => setPageState({ key: pageKey, page: next });
  const setSelected = (ids) => setTickState({ key: listKey, ids });
  useEffect(() => {
    setPageState((last) => (last.key === pageKey ? last : { key: pageKey, page: 1 }));
  }, [pageKey]);
  useEffect(() => {
    setTickState((last) => (last.key === listKey ? last : { key: listKey, ids: [] }));
  }, [listKey]);
  useEffect(() => {
    onPage?.(page);
  }, [page, onPage]);

  const { rows, total, loading, turning, ready, failed, reload, patch } = useFormsRows({
    statusFilter,
    searchTerm,
    filters,
    sortBy: sort.key,
    sortDirection: sort.direction,
    perPage,
    page,
  });

  // A page past the end (an old address, or its last row was just removed).
  // Only the total decides: rows leave the screen before the server has answered.
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  useEffect(() => {
    if (ready && !failed && page > lastPage) {
      setPageState({ key: pageKey, page: lastPage });
    }
  }, [ready, failed, page, lastPage, pageKey]);

  const [deleting, setDeleting] = useState(null); // { form, notices }
  const [noticesBusy, setNoticesBusy] = useState(null);
  const noticesGuard = useRef(createNoticesGuard()).current;
  const [statusModal, setStatusModal] = useState(null); // { form, value }
  const [selectMode, setSelectMode] = useState(false);
  const { createSuccessNotice, createErrorNotice } = useDispatch(noticesStore);

  // A column an add-on brings (for example conversion). Nothing is shown,
  // fetched or reserved without one. Forms in the Trash collect nothing.
  const [extraColumn] = getSlotItems('forms.list.column');
  const showExtra = !!extraColumn && !inTrash && visibleColumns.includes('performance');

  const compact = rootWidth !== null && rootWidth < (showExtra ? COMPACT_BELOW_WITH_EXTRA : COMPACT_BELOW);
  const selecting = selected.length > 0;
  const canTick = !compact || selectMode || selecting;

  // The bar with the actions goes away with the last tick. Focus returns to
  // the "Select all" box instead of the top of the page.
  const cardRef = useRef(null);
  // Another page or view starts at its first row.
  const scrollRef = useRef(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [page, pageKey]);
  const wasSelecting = useRef(false);
  useEffect(() => {
    if (wasSelecting.current && !selecting && document.activeElement === document.body) {
      cardRef.current?.querySelector('thead input[type="checkbox"], .sf-data-table__compact-all input')?.focus();
    }
    wasSelecting.current = selecting;
  }, [selecting]);

  useEffect(() => {
    const handleFormSaved = () => reload();
    window.addEventListener('subtleforms:form-saved', handleFormSaved);
    return () => window.removeEventListener('subtleforms:form-saved', handleFormSaved);
  }, [reload]);

  /** Load the list and the counts again after a change. */
  const refresh = () => {
    onFormsChanged?.();
    return reload();
  };
  // An Undo can be used after the tab has changed; it must refresh the view
  // that is on screen then.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const removeRows = (ids) => patch((all) => all.filter((form) => !ids.includes(form.id)));

  const copyShortcode = async (form) => {
    try {
      await navigator.clipboard.writeText(shortcodeOf(form));
      createSuccessNotice(__('Shortcode copied', 'subtleforms'), snackbar);
      return true;
    } catch (error) {
      createErrorNotice(
        sprintf(
          /* translators: %s: shortcode */
          __('The shortcode could not be copied. It is %s', 'subtleforms'),
          shortcodeOf(form)
        ),
        { ...snackbar, explicitDismiss: true }
      );
      return false;
    }
  };

  // The copy is made on the server in one request: a draft with a new ID and
  // no entries. A failure shows the real reason.
  const duplicate = async (form) => {
    const { ok, body } = await apiPost(`/forms/${form.id}/duplicate`, {});
    if (ok && (body?.id ?? body?.data?.id)) {
      createSuccessNotice(__('Form duplicated', 'subtleforms'), snackbar);
      refreshRef.current();
      return;
    }
    const reason = body?.error?.message || body?.message || '';
    createErrorNotice(
      reason
        ? sprintf(
            /* translators: %s: reason the copy failed */
            __('Failed to duplicate form: %s', 'subtleforms'),
            reason
          )
        : __('Failed to duplicate form. Please try again.', 'subtleforms'),
      { ...snackbar, explicitDismiss: true }
    );
  };

  /** Restore forms, each to the status it had. */
  const restore = async (ids) => {
    let putBack;
    if (inTrash) {
      putBack = removeRows(ids);
      setSelected([]);
    }
    const saved = await runEach(ids, (id) => apiPost(`/forms/${id}/restore`));
    putBack?.(ids.filter((id) => !saved.includes(id)));
    const done = saved.length;
    if (done === ids.length) {
      createSuccessNotice(
        sprintf(
          /* translators: %d: number of forms */
          _n('%d form restored', '%d forms restored', done, 'subtleforms'),
          done
        ),
        snackbar
      );
    } else {
      createErrorNotice(
        sprintf(
          /* translators: 1: restored, 2: selected */
          __('Some forms could not be restored (%1$d of %2$d restored).', 'subtleforms'),
          done,
          ids.length
        ),
        snackbar
      );
    }
    refreshRef.current();
  };

  /** Move forms to the Trash, with an Undo, or delete the ones in it for good. */
  const remove = async (ids) => {
    const putBack = removeRows(ids);
    setSelected([]);
    const moved = await runEach(ids, (id) => apiDelete(`/forms/${id}?${inTrash ? 'force=1' : 'move_to_trash=1'}`));
    putBack(ids.filter((id) => !moved.includes(id)));
    const undo = {
      actions: [{ label: __('Undo', 'subtleforms'), onClick: () => restore(moved) }],
    };
    if (moved.length === ids.length) {
      createSuccessNotice(
        sprintf(
          inTrash
            ? /* translators: %d: number of forms */
              _n('%d form permanently deleted', '%d forms permanently deleted', moved.length, 'subtleforms')
            : /* translators: %d: number of forms */
              _n('%d form moved to the Trash', '%d forms moved to the Trash', moved.length, 'subtleforms'),
          moved.length
        ),
        inTrash ? snackbar : { ...snackbar, ...undo }
      );
    } else {
      createErrorNotice(
        sprintf(
          /* translators: 1: forms deleted, 2: forms selected */
          __('Some forms could not be deleted (%1$d of %2$d deleted).', 'subtleforms'),
          moved.length,
          ids.length
        ),
        !inTrash && moved.length ? { ...snackbar, ...undo } : snackbar
      );
    }
    refreshRef.current();
  };

  const changeStatus = async (ids, status) => {
    const putBack = patch((all) => all.map((form) => (ids.includes(form.id) ? { ...form, status } : form)));
    const saved = await runEach(ids, (id) => apiPut(`/forms/${id}`, { status }));
    putBack(ids.filter((id) => !saved.includes(id)));
    const done = saved.length;
    if (done === ids.length) {
      createSuccessNotice(
        ids.length === 1
          ? __('Status updated', 'subtleforms')
          : sprintf(
              /* translators: %d: number of forms */
              _n('%d form updated', '%d forms updated', done, 'subtleforms'),
              done
            ),
        snackbar
      );
    } else {
      createErrorNotice(
        ids.length === 1
          ? __('Failed to update status', 'subtleforms')
          : sprintf(
              /* translators: 1: forms updated, 2: forms selected */
              __('Some forms could not be updated (%1$d of %2$d updated).', 'subtleforms'),
              done,
              ids.length
            ),
        snackbar
      );
    }
    refreshRef.current();
  };

  const bulkStatus = (ids, status) => {
    setSelected([]);
    return changeStatus(ids, status);
  };

  // Open the delete confirm. A permanent delete first asks add-ons for notices.
  const askDelete = async (form) => {
    let notices = [];
    const token = noticesGuard.next();
    if (isTrashed(form)) {
      setNoticesBusy(form.id);
      notices = await fetchDeleteNotices({ type: 'forms', ids: [form.id] });
      if (!noticesGuard.isLatest(token)) return;
      setNoticesBusy(null);
    }
    setDeleting({ form, notices });
  };

  const askBulkDelete = async (ids) => {
    let notices = [];
    const token = noticesGuard.next();
    if (inTrash) {
      setNoticesBusy('bulk');
      notices = await fetchDeleteNotices({ type: 'forms', ids });
      if (!noticesGuard.isLatest(token)) return;
      setNoticesBusy(null);
    }
    const confirmed = await confirmDialog({
      destructive: true,
      notices,
      confirmText: inTrash ? __('Delete permanently', 'subtleforms') : __('Move to Trash', 'subtleforms'),
      message: sprintf(
        inTrash
          ? /* translators: %d: number of forms */
            _n(
              'Delete %d form permanently? Its entries are deleted too. This cannot be undone.',
              'Delete %d forms permanently? Their entries are deleted too. This cannot be undone.',
              ids.length,
              'subtleforms'
            )
          : /* translators: %d: number of forms */
            _n(
              'Move %d form to the Trash? You can restore it from the Trash tab.',
              'Move %d forms to the Trash? You can restore them from the Trash tab.',
              ids.length,
              'subtleforms'
            ),
        ids.length
      ),
    });
    if (confirmed) {
      await remove(ids);
    }
  };

  const openForm = (form) => {
    window.location.href = formEditUrl(form.id);
  };

  const rowMenu = (form) => {
    const label = sprintf(
      /* translators: %s: form name */
      __('More actions for %s', 'subtleforms'),
      form.title
    );
    const busy = noticesBusy === form.id;
    if (isTrashed(form)) {
      return (
        <RowMenu
          label={label}
          busy={busy}
          items={[
            { key: 'restore', label: __('Restore', 'subtleforms'), icon: <Icon.Undo size={16} />, onClick: () => restore([form.id]) },
            {
              key: 'delete',
              label: __('Delete permanently', 'subtleforms'),
              icon: <Icon.Delete size={16} />,
              isDestructive: true,
              onClick: () => askDelete(form),
            },
          ]}
        />
      );
    }
    return (
      <RowMenu
        label={label}
        items={[
          [
            { key: 'edit', label: __('Edit', 'subtleforms'), icon: <Icon.Edit size={16} />, onClick: () => openForm(form) },
            {
              key: 'entries',
              label: __('View submissions', 'subtleforms'),
              icon: <Icon.Inbox size={16} />,
              onClick: () => {
                window.location.href = formEntriesUrl(form.id);
              },
            },
            { key: 'copy', label: __('Copy shortcode', 'subtleforms'), icon: <Icon.Code size={16} />, onClick: () => copyShortcode(form) },
          ],
          [
            {
              key: 'status',
              label: __('Change status', 'subtleforms'),
              icon: <Icon.CheckCircle size={16} />,
              onClick: () => setStatusModal({ form, value: form.status }),
            },
            { key: 'duplicate', label: __('Duplicate', 'subtleforms'), icon: <Icon.Copy size={16} />, onClick: () => duplicate(form) },
          ],
          [
            {
              key: 'trash',
              label: __('Move to Trash', 'subtleforms'),
              icon: <Icon.Delete size={16} />,
              isDestructive: true,
              onClick: () => askDelete(form),
            },
          ],
        ]}
      />
    );
  };

  const columns = [
    {
      key: 'title',
      title: __('Form', 'subtleforms'),
      sortable: true,
      render: (_title, form) => <FormIdentity form={form} />,
    },
    {
      key: 'status',
      title: __('Status', 'subtleforms'),
      sortable: !inTrash,
      render: (_status, form) => (
        <FormStatus form={form} onChange={isTrashed(form) ? undefined : (status) => changeStatus([form.id], status)} />
      ),
    },
    {
      key: 'submission_count',
      title: __('Entries', 'subtleforms'),
      render: (_count, form) => <FormEntries form={form} />,
    },
    showExtra && {
      // The key the View menu and saved column choices already use.
      key: 'performance',
      title: extraColumn.header || '',
      render: (_value, form) => {
        const Cell = extraColumn.component;
        return <Cell form={form} />;
      },
    },
    {
      key: 'updated_at',
      title: __('Updated', 'subtleforms'),
      sortable: true,
      render: (date) => <FormUpdated date={date} />,
    },
    {
      key: 'id',
      title: __('Shortcode', 'subtleforms'),
      render: (_id, form) => <code className='sf-form-shortcode'>{shortcodeOf(form)}</code>,
    },
    {
      key: 'actions',
      title: <span className='screen-reader-text'>{__('Actions', 'subtleforms')}</span>,
      render: (_value, form) => (
        // The wrapper only stops the row's own click; the buttons inside are the controls.
        <span className='sf-form-actions' onClick={(event) => event.stopPropagation()}>
          {isTrashed(form) ? (
            <>
              <Button variant='secondary' size='compact' onClick={() => restore([form.id])}>
                {__('Restore', 'subtleforms')}
                <span className='screen-reader-text'> {form.title}</span>
              </Button>
              <IconAction
                className='sf-form-delete'
                isDestructive
                disabled={noticesBusy === form.id}
                label={sprintf(
                  /* translators: %s: form name */
                  __('Delete %s permanently', 'subtleforms'),
                  form.title
                )}
                icon={<Icon.Delete size={16} />}
                onClick={() => askDelete(form)}
              />
            </>
          ) : (
            <>
              <CopyShortcode form={form} onCopy={copyShortcode} />
              {rowMenu(form)}
            </>
          )}
        </span>
      ),
    },
  ].filter((column) => column && (['title', 'actions'].includes(column.key) || visibleColumns.includes(column.key)));

  const renderCompactRow = (form) => (
    <div className='sf-form-compact'>
      <FormTile form={form} />
      <div className='sf-form-compact__main'>
        <FormTitle form={form} />
        <div className='sf-form-compact__meta'>
          <FormStatus form={form} />
          <FormEntries form={form} withWord />
        </div>
      </div>
      {rowMenu(form)}
    </div>
  );

  const bulkActions = useMemo(
    () =>
      inTrash
        ? [
            { key: 'restore', label: __('Restore', 'subtleforms'), icon: <Icon.Undo size={16} />, onClick: restore },
            {
              key: 'delete',
              label: __('Delete permanently', 'subtleforms'),
              icon: <Icon.Delete size={16} />,
              onClick: askBulkDelete,
              busy: noticesBusy === 'bulk',
              isDestructive: true,
            },
          ]
        : [
            {
              key: 'publish',
              label: __('Publish', 'subtleforms'),
              icon: <Icon.CheckCircle size={16} />,
              onClick: (ids) => bulkStatus(ids, 'published'),
            },
            {
              key: 'draft',
              label: __('Move to draft', 'subtleforms'),
              icon: <Icon.PenLine size={16} />,
              onClick: (ids) => bulkStatus(ids, 'draft'),
            },
            {
              key: 'trash',
              label: __('Move to Trash', 'subtleforms'),
              icon: <Icon.Delete size={16} />,
              onClick: askBulkDelete,
              isDestructive: true,
            },
          ],
    [inTrash, noticesBusy, listKey, reload] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const empty = formsEmptyState(searchTerm, statusFilter, filtered);
  const emptyNode = failed ? (
    <div role='alert'>
      <EmptyState
        icon={<Icon.AlertCircle size={20} />}
        title={__('Forms could not be loaded.', 'subtleforms')}
        text={__('Check your connection, then try again.', 'subtleforms')}
        action={
          <Button variant='primary' onClick={reload}>
            {__('Retry', 'subtleforms')}
          </Button>
        }
      />
    </div>
  ) : (
    <EmptyState
      icon={searchTerm || filtered ? <Icon.Search size={20} /> : <Icon.FileText size={20} />}
      title={empty.title}
      text={empty.text}
      action={
        empty.showCreate || empty.showClear || empty.showClearFilters ? (
          <div className='sf-forms-list__empty-actions'>
            {empty.showCreate && (
              <>
                <Button variant='primary' icon={<Icon.Plus size={16} />} onClick={onNewForm}>
                  {__('New form', 'subtleforms')}
                </Button>
                <Button variant='secondary' onClick={onImport}>
                  {__('Import forms', 'subtleforms')}
                </Button>
              </>
            )}
            {empty.showClear && (
              <Button variant='secondary' onClick={onClearSearch}>
                {__('Clear search', 'subtleforms')}
              </Button>
            )}
            {empty.showClearFilters && (
              <Button variant='secondary' onClick={onClearFilters}>
                {__('Clear all filters', 'subtleforms')}
              </Button>
            )}
            {empty.showSearchAll && (
              <Button variant='tertiary' onClick={onSearchAll}>
                {__('Search all forms', 'subtleforms')}
              </Button>
            )}
          </div>
        ) : null
      }
    />
  );

  return (
    <>
      <div ref={cardRef} className={clsx('sf-list-card', 'sf-forms-list', { 'is-compact': compact })}>
        {(compact || !selecting) &&
          toolbar?.({
            compact,
            selecting,
            selectMode,
            onSelectMode: (on) => {
              setSelectMode(on);
              if (!on) setSelected([]);
            },
          })}
        {filterBar}
        {/* The same scrolling pane as the Submissions list: the page stays, the rows
            move. On a phone the whole page scrolls. */}
        <div className={clsx('sf-inbox', phone ? 'sf-inbox--off' : 'sf-inbox--below')}>
          <div ref={scrollRef} className='sf-inbox__list'>
            <ListTable
              look='list'
              wrapperRef={rootRef}
              className={clsx({ 'is-turning-page': turning })}
              compact={compact}
              columns={columns}
              rows={rows}
              renderCompactRow={renderCompactRow}
              totalItems={total}
              currentPage={page}
              perPage={perPage}
              sort={sort}
              onSort={(key, direction) => setSort({ key, direction })}
              extraSorts={EXTRA_SORTS}
              onPageChange={setPage}
              onPerPageChange={(size) => setPerPage(parseInt(size, 10))}
              loading={loading}
              virtualize={false}
              selected={selected}
              onSelect={canTick ? setSelected : undefined}
              bulkActions={bulkActions}
              onRowClick={inTrash ? null : openForm}
              empty={emptyNode}
              notice={
                failed && rows.length > 0 ? (
                  <Notice status='error' isDismissible={false}>
                    {__('Forms could not be loaded.', 'subtleforms')}{' '}
                    <Button variant='link' onClick={reload}>
                      {__('Retry', 'subtleforms')}
                    </Button>
                  </Notice>
                ) : null
              }
            />
          </div>
        </div>
      </div>

      <div className='sf-forms-after'>
        {!inTrash && !searchTerm && !filtered && rows.length > 0 && total <= 3 && (
          <ContextualTip id='forms-list-shortcuts' variant='info' dismissible>
            {__('Tip: click a form to open it, or use its … menu to duplicate it or move it to the Trash.', 'subtleforms')}
          </ContextualTip>
        )}
        <ReviewPromptCard slim />
      </div>

      {deleting && (
        <ConfirmModal
          onCancel={() => setDeleting(null)}
          notices={deleting.notices}
          title={
            isTrashed(deleting.form)
              ? __('Delete form permanently', 'subtleforms')
              : __('Move form to the Trash', 'subtleforms')
          }
          message={deleteMessage(deleting.form)}
          onConfirm={() => {
            const { form } = deleting;
            setDeleting(null);
            remove([form.id]);
          }}
          confirmLabel={isTrashed(deleting.form) ? __('Delete permanently', 'subtleforms') : __('Move to Trash', 'subtleforms')}
          destructive
        />
      )}

      {statusModal && (
        <Modal
          title={__('Change status', 'subtleforms')}
          onRequestClose={() => setStatusModal(null)}
          className='subtleforms-status-modal'>
          <div className='subtleforms-admin'>
            <SelectControl
              label={__('Status', 'subtleforms')}
              value={statusModal.value}
              onChange={(value) => setStatusModal({ ...statusModal, value })}
              options={statusChoices().map(({ value, label }) => ({ value, label }))}
              help={statusChoices().find(({ value }) => value === statusModal.value)?.info}
            />
            <div className='sf-modal-actions'>
              <Button variant='tertiary' onClick={() => setStatusModal(null)}>
                {__('Cancel', 'subtleforms')}
              </Button>
              <Button
                variant='primary'
                onClick={() => {
                  const { form, value } = statusModal;
                  setStatusModal(null);
                  if (value !== form.status) {
                    changeStatus([form.id], value);
                  }
                }}>
                {__('Update', 'subtleforms')}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

/** What deleting this form does, in words. */
function deleteMessage(form) {
  const count = Number(form.submission_count) || 0;
  if (isTrashed(form)) {
    return count > 0
      ? sprintf(
          /* translators: %1$d: number of submissions belonging to this form */
          __(
            'Are you sure you want to permanently delete this form? It has %1$d submissions which will also be permanently deleted. This action cannot be undone.',
            'subtleforms'
          ),
          count
        )
      : __('Are you sure you want to permanently delete this form? This action cannot be undone.', 'subtleforms');
  }
  return count > 0
    ? sprintf(
        /* translators: %1$d: number of submissions belonging to this form */
        __(
          'Move this form to the Trash? It has %1$d submissions, which will be kept with the form and can be restored.',
          'subtleforms'
        ),
        count
      )
    : __('Move this form to the Trash? You can restore it or delete it permanently from the Trash tab.', 'subtleforms');
}
