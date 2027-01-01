import { submissionStatus, submissionTone } from '../utils/submissionStatus';
import { loadUntilFound } from '../utils/loadUntil';
import { markRowRead } from '../utils/markRowRead';
import {
  useState,
  useEffect,
  useRef,
  forwardRef,
  useImperativeHandle,
} from '@wordpress/element';
import { Button, SelectControl } from '../ui/controls';
import { __, _n, sprintf } from '@wordpress/i18n';
import { useDispatch } from '@wordpress/data';
import { store as noticesStore } from '@wordpress/notices';
import clsx from 'clsx';
import { ListTable, StatusBadge, RelativeTime, EmptyState, InlineNotice } from '../ui/kit';
import { ConfirmModal } from '../ui/modals';
import { apiGet } from '../utils/api';
import { apiClient } from '../data';
import { fetchDeleteNotices, createNoticesGuard } from '../utils/deleteNotices';
import { Icon } from '../ui';
import { keepRowsAfterFailedLoad, listQueryKey } from '../utils/failedLoad';
import { startCsvDownload, startCsvDownloadOfIds } from '../utils/csvExport';
import { entrySender } from '../utils/entrySender';
import { matchFilters, matchBulkBody, MATCH_ACTIONS, MATCH_DESTRUCTIVE } from '../utils/bulkMatch';
import { entryAfter } from '../utils/tabCounts';
import useElementWidth from '../hooks/useElementWidth';
import { chunkPagesFor } from '../utils/listChunks';
import SubmissionRowActions, { SubmissionStar } from './SubmissionRowActions';
import ExtensionSlot, { SlotItemBoundary } from './ExtensionSlot';
import { extColumns, withExtVisible } from '../utils/submissionExtColumns';
import './SubmissionsTable.scss';

/** Narrower than this, the columns do not fit and rows become two lines. */
const COMPACT_BELOW = 960;
/** Narrower than this (a phone), the second line gives up its indent so it fits. */
const NARROW_BELOW = 420;

/** Add-on badges for one entry, shown after its status. */
const RowBadges = ({ submission }) => (
  <span className='sf-sub-badges'>
    <ExtensionSlot name='submissions.row.badges' submission={submission} />
  </span>
);

const restNonce =
  window.subtleformsAdmin && window.subtleformsAdmin.restNonce
    ? window.subtleformsAdmin.restNonce
    : null;

export const ALL_COLUMNS = ['id', 'number', 'form_title', 'status', 'browser', 'device', 'created_at', 'actions'];
export const DEFAULT_VISIBLE = ['id', 'number', 'form_title', 'status', 'created_at', 'actions'];
export const COLUMN_LABELS = {
  id: __('Submitter', 'subtleforms'),
  number: __('ID', 'subtleforms'),
  form_title: __('Form', 'subtleforms'),
  status: __('Status', 'subtleforms'),
  browser: __('Browser', 'subtleforms'),
  device: __('Device', 'subtleforms'),
  created_at: __('Received', 'subtleforms'),
};

/** Rows with each entry once, first occurrence kept. */
function uniqueRows(rows) {
  const seen = new Set();
  return (Array.isArray(rows) ? rows : []).filter((row) => {
    const id = String(row?.id ?? '');
    if (!id || seen.has(id)) return !id;
    seen.add(id);
    return true;
  });
}

const SubmissionsTable = forwardRef(
  (
    {
      formId,
      showFormColumn = true,
      onRowClick,
      searchTerm,
      statusFilter = 'all',
      dateRange = 'all',
      fieldValue = '',
      processingStatus = '',
      visibleColumns,
      readingId = null,
      density = 'default',
      onNeighbors = null,
      onEntriesChanged = null,
    },
    ref
  ) => {
    // The list switches to compact two-line rows when its own width is too
    // small for the columns (a narrow pane beside the entry, a phone).
    const [rootRef, rootWidth] = useElementWidth();
    const extraColumns = ['browser', 'device'].filter((key) => (visibleColumns || []).includes(key)).length;
    const compact = rootWidth !== null && rootWidth < COMPACT_BELOW + extraColumns * 90;
    const narrow = compact && rootWidth < NARROW_BELOW;
    // Chunked prefetch: buffer accumulates rows; sliced client-side per page.
    // Each API call fetches CHUNK_PAGES pages at once.
    const CHUNK_PAGES = 5;
    // The loaded rows and the page on screen, in one state: after a request
    // they must change together, never one render apart.
    // buffer: one run of rows. bufferStart: the row of the whole list it starts
    // at, 0 or further on after a jump to a page that was not loaded.
    // pagesLoaded: the last page it reaches, counted from the start of the list.
    const [loaded, setLoaded] = useState({
      buffer: [],
      bufferStart: 0,
      pagesLoaded: 0,
      totalItems: 0,
      currentPage: 1,
    });
    const { buffer, bufferStart, pagesLoaded, totalItems, currentPage } = loaded;
    const updateLoaded = (patch) => setLoaded((prev) => ({ ...prev, ...patch }));
    const setBuffer = (next) =>
      setLoaded((prev) => ({ ...prev, buffer: typeof next === 'function' ? next(prev.buffer) : next }));
    const setCurrentPage = (page) =>
      setLoaded((prev) => (prev.currentPage === page ? prev : { ...prev, currentPage: page }));
    // The page a jump is loading, or 0.
    const [jumping, setJumping] = useState(0);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(true);
    const [perPage, setPerPage] = useState(20);
    const [sortBy, setSortBy] = useState('created_at');
    const [sortDirection, setSortDirection] = useState('desc');
    const [deleteModal, setDeleteModal] = useState(null);
    const [selectedSubmissions, setSelectedSubmissions] = useState([]);
    const [bulkDelete, setBulkDelete] = useState(null);
    // Add-on notices for the permanent delete confirms, and what is being asked.
    // Entries waiting for the "Move to the Trash?" confirm: { ids, notices }.
    const [trashConfirm, setTrashConfirm] = useState(null);
    const [deleteNotices, setDeleteNotices] = useState([]);
    const [noticesBusy, setNoticesBusy] = useState(null);
    const noticesGuard = useRef(createNoticesGuard()).current;
    // Every entry that matches the view is selected (not only the page), and
    // the destructive action waiting for a yes.
    const [allMatching, setAllMatching] = useState(false);
    const [matchConfirm, setMatchConfirm] = useState(null);
    const isPrefetchingRef = useRef(false);
    const prefetchPromiseRef = useRef(null);
    const stepRef = useRef(async () => ({ id: null }));
    const prefetchRef = useRef(async () => []);
    const bufferRef = useRef([]);
    const bufferStartRef = useRef(0);
    // Selected rows that a jump took out of the buffer. Bulk actions still need them.
    const keptRowsRef = useRef([]);
    const totalRef = useRef(0);
    const perPageRef = useRef(perPage);
    const pagesLoadedRef = useRef(0);
    bufferRef.current = buffer;
    bufferStartRef.current = bufferStart;
    totalRef.current = totalItems;
    // How many entries match the filters, once the list has loaded them.
    const matchCountRef = useRef(null);
    matchCountRef.current = loading || error ? null : totalItems;
    // Finished loading without an error and showing no rows.
    const emptyRef = useRef(false);
    emptyRef.current = !loading && !error && buffer.length === 0;
    perPageRef.current = perPage;
    pagesLoadedRef.current = pagesLoaded;
    // Each fresh load starts a new generation; answers from an older one
    // (another tab, filter or a slower request) are ignored so rows are
    // never shown twice or put back after a change (2.3.3).
    const generationRef = useRef(0);
    const loadedQueryRef = useRef('');
    const { createSuccessNotice, createErrorNotice } =
      useDispatch(noticesStore);

    // Fresh load on any filter, sort, or perPage change
    useEffect(() => {
      loadFresh();
    }, [formId, statusFilter, searchTerm, dateRange, fieldValue, processingStatus, sortBy, sortDirection, perPage]);

    // A change of view or page ends the "all matching" selection.
    useEffect(() => {
      setAllMatching(false);
    }, [formId, statusFilter, searchTerm, dateRange, fieldValue, processingStatus, perPage, currentPage]);

    // Prefetch next batch when user reaches 3rd page of loaded window
    useEffect(() => {
      if (pagesLoaded === 0) return;
      const totalPages = Math.ceil(totalItems / perPage);
      if (
        currentPage >= pagesLoaded - 2 &&
        pagesLoaded < totalPages &&
        !isPrefetchingRef.current
      ) {
        prefetchNextChunk();
      }
    }, [currentPage, pagesLoaded, totalItems, perPage]);

    const buildFilterParams = () => {
      const params = new URLSearchParams({
        orderby: sortBy,
        order: sortDirection,
      });
      if (formId) params.append('form_id', formId);
      if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
      if (searchTerm) params.append('search', searchTerm);
      if (fieldValue) params.append('field_value', fieldValue);
      if (processingStatus) params.append('processing_status', processingStatus);
      // The server turns the range into calendar days of the site timezone, so
      // the list, the Dashboard tile and the WP widget count the same entries.
      if (dateRange && dateRange !== 'all') params.append('range', dateRange);
      return params;
    };

    // Fetch one batch: batchIndex 0 → rows 1..(CHUNK_PAGES*perPage), index 1 → next batch, etc.
    const fetchBatch = async (batchIndex) => {
      const batchSize = perPage * chunkPagesFor(perPage, CHUNK_PAGES);
      const params = buildFilterParams();
      // The endpoint pages by offset and ignores `page`.
      params.set('offset', (batchIndex * batchSize).toString());
      params.set('per_page', batchSize.toString());

      const { ok, body, headers } = await apiGet(`/submissions?${params}`);
      if (!ok) throw new Error('API request failed');

      const data = body || {};
      let rows = [];
      let total = 0;

      if (data && Array.isArray(data.data)) {
        rows = data.data;
        total =
          data.meta && typeof data.meta.total === 'number'
            ? data.meta.total
            : parseInt(headers?.get('X-WP-Total') || '0');
      } else if (data && data.submissions) {
        rows = data.submissions;
        total = data.total || 0;
      } else if (Array.isArray(data)) {
        rows = data;
        total = parseInt(headers?.get('X-WP-Total') || '0');
      }
      return { rows, total };
    };

    // Full reset + reload from page 1 (fresh filters/sort)
    const loadFresh = async () => {
      const requestQuery = listQueryKey([
        formId, statusFilter, searchTerm, dateRange, fieldValue, processingStatus, sortBy, sortDirection, perPage,
      ]);
      setError(null);
      setLoading(true);
      setCurrentPage(1);
      setJumping(0);
      const generation = ++generationRef.current;

      try {
        const { rows, total } = await fetchBatch(0);
        if (generation !== generationRef.current) return;
        loadedQueryRef.current = requestQuery;
        updateLoaded({
          buffer: uniqueRows(rows),
          bufferStart: 0,
          pagesLoaded: Math.ceil(rows.length / perPage) || 0,
          totalItems: total,
          currentPage: 1,
        });
      } catch (err) {
        if (generation !== generationRef.current) return;
        setError(__('Entries could not be loaded.', 'subtleforms'));
        if (!keepRowsAfterFailedLoad(loadedQueryRef.current, requestQuery)) {
          updateLoaded({ buffer: [], bufferStart: 0, pagesLoaded: 0, totalItems: 0 });
        } else {
          // The rows stay, so stay on a page that shows them.
          setCurrentPage(Math.floor(bufferStartRef.current / perPage) + 1);
        }
      } finally {
        if (generation === generationRef.current) setLoading(false);
      }
    };

    // Background prefetch: appends next batch to buffer.
    // Returns the buffer after the fetch so Previous/Next can cross a page
    // that has not been loaded yet. Concurrent callers share one request.
    const prefetchNextChunk = () => {
      if (prefetchPromiseRef.current) {
        return prefetchPromiseRef.current;
      }
      if (bufferStartRef.current + bufferRef.current.length >= totalRef.current) {
        return Promise.resolve(bufferRef.current);
      }

      isPrefetchingRef.current = true;
      const batchIndex = Math.ceil(pagesLoadedRef.current / chunkPagesFor(perPageRef.current, CHUNK_PAGES));
      const generation = generationRef.current;
      const pending = (async () => {
        try {
          const { rows, total } = await fetchBatch(batchIndex);
          if (generation !== generationRef.current) {
            return bufferRef.current;
          }
          if (rows.length > 0) {
            const next = uniqueRows([...bufferRef.current, ...rows]);
            bufferRef.current = next;
            pagesLoadedRef.current += Math.ceil(rows.length / perPageRef.current);
            totalRef.current = total;
            updateLoaded({ buffer: next, pagesLoaded: pagesLoadedRef.current, totalItems: total });
          }
          return bufferRef.current;
        } catch (err) {
          console.warn('SubtleForms: prefetch failed', err);
          return bufferRef.current;
        } finally {
          // A jump may have let go of this request already.
          if (prefetchPromiseRef.current === pending) {
            isPrefetchingRef.current = false;
            prefetchPromiseRef.current = null;
          }
        }
      })();
      prefetchPromiseRef.current = pending;
      return pending;
    };

    // Load the batch that holds a page and make it the buffer. The rows on
    // screen stay until it arrives. Resolves with whether it did.
    const jumpToPage = async (page) => {
      const chunk = chunkPagesFor(perPage, CHUNK_PAGES);
      const batchIndex = Math.floor((page - 1) / chunk);
      const generation = ++generationRef.current;
      isPrefetchingRef.current = false;
      prefetchPromiseRef.current = null;
      setError(null);
      setJumping(page);
      try {
        const { rows, total } = await fetchBatch(batchIndex);
        if (generation !== generationRef.current) return false;
        const next = uniqueRows(rows);
        keptRowsRef.current = knownRows().filter((row) => selectedSubmissions.includes(row.id));
        bufferRef.current = next;
        bufferStartRef.current = batchIndex * chunk * perPage;
        pagesLoadedRef.current = batchIndex * chunk + Math.ceil(rows.length / perPage);
        totalRef.current = total;
        updateLoaded({
          buffer: next,
          bufferStart: bufferStartRef.current,
          pagesLoaded: pagesLoadedRef.current,
          totalItems: total,
          // Entries may have gone since the page numbers were drawn.
          currentPage: Math.min(page, Math.max(1, Math.ceil(total / perPage))),
        });
        return true;
      } catch (err) {
        if (generation === generationRef.current) {
          setError(__('Entries could not be loaded.', 'subtleforms'));
        }
        return false;
      } finally {
        if (generation === generationRef.current) setJumping(0);
      }
    };

    const knownRows = () => [...bufferRef.current, ...keptRowsRef.current];

    // Move to the previous or next entry in the filtered list, loading the
    // next batch and turning the page when the neighbour is not on screen.
    const stepEntry = async (id, direction) => {
      let rows = bufferRef.current;
      const index = rows.findIndex((row) => String(row.id) === String(id));
      if (index < 0) {
        return { id: null };
      }
      let target = index + (direction === 'next' ? 1 : -1);
      if (target < 0 && bufferStartRef.current > 0) {
        // The first row after a jump: its neighbour is in the batch before.
        const page = Math.floor((bufferStartRef.current - 1) / perPageRef.current) + 1;
        if (!(await jumpToPage(page)) || bufferRef.current.length === 0) {
          return { id: null };
        }
        return { id: bufferRef.current[bufferRef.current.length - 1].id };
      }
      while (target >= rows.length && direction === 'next' && bufferStartRef.current + rows.length < totalRef.current) {
        const before = rows.length;
        rows = await prefetchNextChunk();
        if (!rows || rows.length <= before) {
          break;
        }
        target = index + 1;
      }
      if (target < 0 || target >= rows.length) {
        return { id: null };
      }
      setCurrentPage(Math.floor((bufferStartRef.current + target) / perPageRef.current) + 1);
      return { id: rows[target].id };
    };

    stepRef.current = stepEntry;
    prefetchRef.current = prefetchNextChunk;

    const removeEntry = (id) => {
      const next = bufferRef.current.filter((row) => String(row.id) !== String(id));
      if (next.length === bufferRef.current.length) {
        return;
      }
      bufferRef.current = next;
      totalRef.current = Math.max(0, totalRef.current - 1);
      updateLoaded({ buffer: next, totalItems: totalRef.current });
    };

    // Show a change made elsewhere (the entry pane) in the row.
    const patchEntry = (id, patch) => {
      const next = bufferRef.current.map((row) => (String(row.id) === String(id) ? { ...row, ...patch } : row));
      bufferRef.current = next;
      setBuffer(next);
    };

    // Expose refresh method via ref for real-time updates.
    // step goes through a ref so the handle does not change on every render.
    useImperativeHandle(
      ref,
      () => ({
        refreshData: loadFresh,
        step: (id, direction) => stepRef.current(id, direction),
        removeEntry: (id) => removeEntry(id),
        patchEntry: (id, patch) => patchEntry(id, patch),
        // Entries matching the current filters, or null while the list is
        // loading or could not load (the export button asks before it starts).
        matchCount: () => matchCountRef.current,
        // True once the list has loaded and shows no rows.
        isEmpty: () => emptyRef.current,
      }),
      [loadFresh]
    );

    // Tell the page whether the open entry has a neighbour in this list.
    useEffect(() => {
      if (!onNeighbors) {
        return;
      }
      const index = readingId
        ? buffer.findIndex((row) => String(row.id) === String(readingId))
        : -1;
      onNeighbors({
        hasPrev: index > 0 || (index === 0 && bufferStart > 0),
        hasNext: index >= 0 && (index < buffer.length - 1 || bufferStart + buffer.length < totalItems),
        // The place in the whole filtered list, or 0 when the entry is not in it.
        position: index >= 0 ? bufferStart + index + 1 : 0,
        total: totalItems,
      });
    }, [buffer, bufferStart, readingId, totalItems, onNeighbors]);

    // The first time an entry opens, show the page that contains its row.
    // Later page changes are the admin's, so this does not pull them back.
    const revealedRef = useRef(null);
    useEffect(() => {
      if (!readingId) {
        revealedRef.current = null;
        return;
      }
      if (String(revealedRef.current) === String(readingId)) {
        return;
      }
      const index = buffer.findIndex((row) => String(row.id) === String(readingId));
      if (index < 0) {
        return;
      }
      revealedRef.current = readingId;
      setCurrentPage(Math.floor((bufferStart + index) / perPage) + 1);
    }, [readingId, buffer, bufferStart, perPage]);

    // A direct link can point past the first loaded batch. Keep fetching
    // until that row is in the list, so it can be highlighted and browsed.
    useEffect(() => {
      // After a jump the open entry can be on a page the admin left.
      if (!readingId || loading || totalItems === 0 || bufferStartRef.current > 0) {
        return undefined;
      }
      let cancelled = false;
      loadUntilFound({
        readingId,
        getRows: () => bufferRef.current,
        getTotal: () => totalRef.current,
        prefetch: () => prefetchRef.current(),
      }).then(() => {
        if (!cancelled) {
          setBuffer(bufferRef.current.slice());
        }
      });
      return () => {
        cancelled = true;
      };
    }, [readingId, loading, totalItems]);

    useEffect(() => {
      if (!readingId) {
        return;
      }
      const marked = markRowRead(bufferRef.current, readingId);
      if (!marked.changed) {
        return;
      }
      // Only the row's look changes here. The counts move when the entry pane
      // hears from the server that opening the entry marked it read, which is
      // after the server has done so (issue 130); counting here as well would
      // count the entry twice, and ask for the counts before they changed.
      bufferRef.current = marked.rows;
      setBuffer(marked.rows);
    }, [readingId]);

    const inTrash = statusFilter === 'trash';

    // Restore entries from the Trash to their previous status (2.3.1).
    const restoreEntries = async (ids) => {
      setBuffer((prev) => prev.filter((s) => !ids.includes(s.id)));
      setSelectedSubmissions([]);
      try {
        const done = await runBulk(ids, 'untrash');
        notifyBulk(done, ids.length, __('restored', 'subtleforms'));
      } catch (_err) {
        notifyBulk(0, ids.length, '');
      }
    };

    // Deleting moves entries to the Trash; the snackbar offers Undo (2.3.1).
    const trashEntries = async (ids) => {
      const rows = knownRows().filter((row) => ids.includes(row.id));
      setBuffer((prev) => prev.filter((s) => !ids.includes(s.id)));
      setSelectedSubmissions([]);
      try {
        const done = await runBulk(ids, 'trash');
        if (done === ids.length) {
          createSuccessNotice(
            sprintf(
              /* translators: %d: number of entries */
              _n('%d entry moved to the Trash', '%d entries moved to the Trash', done, 'subtleforms'),
              done
            ),
            {
              type: 'snackbar',
              actions: [
                {
                  label: __('Undo', 'subtleforms'),
                  onClick: async () => {
                    const trashed = rows.map((row) => ({ ...row, status: 'trash', trashed_from: row.status }));
                    await runBulk(ids, 'untrash', trashed);
                    loadFresh();
                  },
                },
              ],
            }
          );
        } else {
          notifyBulk(done, ids.length, '');
        }
      } catch (_err) {
        notifyBulk(0, ids.length, '');
      }
    };

    const handleDelete = async (submissionId) => {
      setDeleteModal(null);
      const gone = bufferRef.current.find((row) => row.id === submissionId);
      setBuffer((prev) => prev.filter((s) => s.id !== submissionId));

      try {
        await apiClient.delete(`/submissions/${submissionId}?force=1`);
        onEntriesChanged?.(gone ? [{ before: gone, after: null }] : []);
        createSuccessNotice(__('Entry deleted permanently', 'subtleforms'), {
          type: 'snackbar',
        });
      } catch (err) {
        loadFresh(); // Revert on failure
        onEntriesChanged?.([]);
        createErrorNotice(__('Failed to delete submission', 'subtleforms'), {
          type: 'snackbar',
        });
      }
    };

    // One request for any number of entries (2.3.0). Resolves with how many
    // were changed. The tab counts move for exactly those entries.
    const runBulk = async (ids, action, rows = knownRows()) => {
      const res = await apiClient.post('/submissions/bulk', { ids, action });
      const updated = Array.isArray(res?.updated) ? res.updated : [];
      const changes = updated
        .map((id) => rows.find((row) => String(row.id) === String(id)))
        .filter(Boolean)
        .map((before) => ({ before, after: entryAfter(action, before) }));
      onEntriesChanged?.(changes);
      return updated.length;
    };

    const notifyBulk = (done, total, verb) => {
      if (done === total) {
        createSuccessNotice(
          sprintf(
            /* translators: %1$d: number of entries, %2$s: what happened, e.g. "updated" */
            _n('%1$d entry %2$s', '%1$d entries %2$s', done, 'subtleforms'),
            done,
            verb
          ),
          { type: 'snackbar' }
        );
      } else {
        onEntriesChanged?.([]);
        createErrorNotice(
          sprintf(
            /* translators: %1$d: number done, %2$d: total requested */
            __('Some entries could not be changed (%1$d of %2$d done)', 'subtleforms'),
            done,
            total
          ),
          { type: 'snackbar' }
        );
        loadFresh();
      }
    };

    // Ask add-ons for notices (spinner on the trigger), then open the confirm.
    const withNotices = async (busyKey, args, open) => {
      const token = noticesGuard.next();
      setNoticesBusy(busyKey);
      const notices = await fetchDeleteNotices(args);
      // A newer request took over: this reply must not open or retarget a confirm.
      if (!noticesGuard.isLatest(token)) return;
      setDeleteNotices(notices);
      setNoticesBusy(null);
      open();
    };

    // Entries go straight to the Trash, with Undo. Only when an add-on has
    // something to say about them (a payment, say) does a confirm open first.
    const askTrash = async (ids, busyKey) => {
      const token = noticesGuard.next();
      setNoticesBusy(busyKey);
      const notices = await fetchDeleteNotices({ type: 'move_to_trash', ids });
      const latest = noticesGuard.isLatest(token);
      if (latest) setNoticesBusy(null);
      if (!notices.length) {
        trashEntries(ids);
      } else if (latest) {
        setTrashConfirm({ ids, notices });
      }
    };

    const handleBulkDelete = (ids) => withNotices('bulk', { type: 'entries', ids }, () => setBulkDelete(ids));

    const confirmBulkDelete = async () => {
      const ids = bulkDelete || [];
      setBulkDelete(null);
      setBuffer((prev) => prev.filter((s) => !ids.includes(s.id)));
      setSelectedSubmissions([]);
      try {
        notifyBulk(await runBulk(ids, 'delete'), ids.length, __('deleted permanently', 'subtleforms'));
      } catch (_err) {
        notifyBulk(0, ids.length, '');
      }
    };

    const handleBulkMarkStatus = async (ids, actionType) => {
      const patch = {
        read: { is_read: 1 },
        unread: { is_read: 0 },
        star: { starred: 1 },
        unstar: { starred: 0 },
        spam: { status: 'spam' },
        flagged: { status: 'flagged' },
        restore: { status: null },
      }[actionType];
      if (!patch) {
        return;
      }
      // Optimistic update
      setBuffer((prev) => prev.map((s) => (ids.includes(s.id) ? { ...s, ...patch } : s)));
      setSelectedSubmissions([]);
      try {
        notifyBulk(await runBulk(ids, actionType), ids.length, __('updated', 'subtleforms'));
      } catch (_err) {
        notifyBulk(0, ids.length, '');
      }
    };

    // Bulk actions on every entry that matches the view: the server resolves
    // the entries from the same filters the list sends.
    const view = { formId, statusFilter, searchTerm, fieldValue, processingStatus, dateRange };

    const runMatch = async (action) => {
      setMatchConfirm(null);
      setAllMatching(false);
      setSelectedSubmissions([]);
      try {
        const res = await apiClient.post('/submissions/bulk', matchBulkBody(action, view));
        createSuccessNotice(
          sprintf(
            /* translators: %s: number of entries, with thousands separators */
            __('%s entries updated.', 'subtleforms'),
            Number(res?.affected || 0).toLocaleString()
          ),
          { type: 'snackbar' }
        );
      } catch (err) {
        createErrorNotice(err?.message || __('Entries could not be changed.', 'subtleforms'), { type: 'snackbar' });
      }
      onEntriesChanged?.([]);
      loadFresh();
    };

    const exportMatching = async () => {
      try {
        const outcome = await startCsvDownload(matchFilters(view), { total: totalItems });
        if (outcome === 'empty') {
          createErrorNotice(__('No submissions to export', 'subtleforms'), { type: 'snackbar' });
        } else if (outcome === 'unavailable') {
          createErrorNotice(__('Failed to export submissions', 'subtleforms'), { type: 'snackbar' });
        }
      } catch (err) {
        createErrorNotice(__('Failed to export submissions', 'subtleforms'), { type: 'snackbar' });
      }
    };

    // In "all matching" mode a bulk action goes to the server as one request
    // for the whole view; destructive ones ask first.
    const withMatching = (actions) =>
      allMatching
        ? actions.map((action) => {
            if (action.key === 'export') return { ...action, onClick: exportMatching };
            const key = action.key;
            const serverAction = MATCH_ACTIONS[key];
            if (!serverAction) return action;
            return {
              ...action,
              onClick: () =>
                key === 'delete'
                  ? withNotices('bulk', { type: 'trash', formId: formId ? Number(formId) : undefined }, () => setMatchConfirm(serverAction))
                  : key === 'trash'
                  ? withNotices('bulk', { type: 'move_to_trash', match: matchFilters(view) }, () => setMatchConfirm(serverAction))
                  : MATCH_DESTRUCTIVE.includes(key)
                    ? setMatchConfirm(serverAction)
                    : runMatch(serverAction),
            };
          })
        : actions;

    // What the confirm says for an action on every matching entry. Only the
    // actions in MATCH_DESTRUCTIVE ask first.
    const matchConfirmText = (action) => {
      const number = Number(totalItems).toLocaleString();
      if (action === 'spam') {
        return {
          title: __('Mark entries as spam', 'subtleforms'),
          message: sprintf(
            /* translators: %s: number of entries, with thousands separators */
            _n('Mark %s entry as spam?', 'Mark %s entries as spam?', totalItems, 'subtleforms'),
            number
          ),
          confirmLabel: __('Mark as spam', 'subtleforms'),
        };
      }
      if (action === 'delete') {
        return {
          title: __('Delete entries permanently', 'subtleforms'),
          message: sprintf(
            /* translators: %s: number of entries, with thousands separators */
            _n(
              'Delete %s entry permanently? Its uploaded files are deleted too. This cannot be undone.',
              'Delete %s entries permanently? Their uploaded files are deleted too. This cannot be undone.',
              totalItems,
              'subtleforms'
            ),
            number
          ),
          confirmLabel: __('Delete permanently', 'subtleforms'),
        };
      }
      return {
        title: __('Move entries to the Trash', 'subtleforms'),
        message: sprintf(
          /* translators: %s: number of entries, with thousands separators */
          _n('Move %s entry to the Trash?', 'Move %s entries to the Trash?', totalItems, 'subtleforms'),
          number
        ),
        confirmLabel: __('Move to Trash', 'subtleforms'),
      };
    };

    // Export the selected entries as CSV: the same streamed download as the
    // Export CSV button, with the IDs posted in the body (2.8.1).
    const handleExportSelected = async (ids) => {
      try {
        const outcome = await startCsvDownloadOfIds(ids);
        if (outcome === 'empty') {
          createErrorNotice(__('No submissions to export', 'subtleforms'), { type: 'snackbar' });
        } else if (outcome === 'unavailable') {
          createErrorNotice(__('Failed to export submissions', 'subtleforms'), { type: 'snackbar' });
        }
      } catch (err) {
        createErrorNotice(__('Failed to export submissions', 'subtleforms'), { type: 'snackbar' });
      }
    };

    const getRowClassName = (submission) => {
      const classes = [];
      if (readingId && String(submission.id) === String(readingId)) {
        classes.push('sf-submissions-table__row--reading');
      }
      // Priority: spam/flagged > failed > payment_pending > unread
      if (submission.status === 'spam') classes.push('sf-submissions-table__row--spam');
      else if (submission.status === 'flagged') classes.push('sf-submissions-table__row--flagged');
      else if (submission.status === 'failed' || submission.status === 'payment_failed') classes.push('sf-submissions-table__row--failed');
      else if (submission.status === 'payment_pending') classes.push('sf-submissions-table__row--payment-pending');
      else if (parseInt(submission.is_read, 10) === 0) classes.push('sf-submissions-table__row--unread');
      return classes.join(' ');
    };

    const handleRowClick = (submission) => {
      if (onRowClick) {
        onRowClick(submission);
      } else {
        window.location.href = `admin.php?page=subtleforms-submissions&submission_id=${
          submission.id
        }${formId ? `&form_id=${formId}` : ''}`;
      }
    };

    const handleSort = (column, direction) => {
      // The ID column has its own key; the server sorts entries by `id`.
      setSortBy(column === 'number' ? 'id' : column);
      setSortDirection(direction);
    };

    const handlePageChange = (page) => {
      const first = (page - 1) * perPage;
      const last = Math.min(first + perPage, totalItems);
      if (first >= bufferStart && last <= bufferStart + buffer.length) {
        // A jump still on its way must not take the admin off this page.
        if (jumping) {
          generationRef.current += 1;
          setJumping(0);
        }
        setCurrentPage(page);
        return;
      }
      if (jumping !== page) {
        jumpToPage(page);
      }
    };

    const handlePerPageChange = (newPerPage) => {
      setPerPage(parseInt(newPerPage));
      setCurrentPage(1);
    };

    const getBrowserDevice = (userAgent) => {
      if (!userAgent) return { browser: 'N/A', device: 'N/A' };
      const browser =
        userAgent
          .match(/(Chrome|Firefox|Safari|Edge|Opera)\/[\d.]+/)?.[0]
          ?.split('/')[0] || 'Other';
      const device = userAgent.match(/Mobile|Android|iPhone|iPad/)
        ? 'Mobile'
        : 'Desktop';
      return { browser, device };
    };

    // Who sent it: a name answer, else an email answer, else Anonymous.
    // Other answers are never used as the sender (PAY2-06).
    const summarize = (submission) => entrySender(submission.payload);


    const isUnreadRow = (submission) => parseInt(submission.is_read, 10) === 0;
    const isVisible = (key) => !Array.isArray(visibleColumns) || visibleColumns.includes(key);

    const renderStar = (submission) => (
      <SubmissionStar submission={submission} onMark={(id, action) => handleBulkMarkStatus([id], action)} />
    );

    // The row opens on a click anywhere; this button opens it from the keyboard.
    const renderOpener = (submission, className, text) => (
      <button
        type='button'
        className={clsx('sf-sub-open', className)}
        title={text}
        onClick={(event) => {
          event.stopPropagation();
          handleRowClick(submission);
        }}>
        {text}
        {isUnreadRow(submission) && <span className='screen-reader-text'> {__('(unread)', 'subtleforms')}</span>}
      </button>
    );

    const renderStatus = (status) => <StatusBadge tone={submissionTone(status)}>{submissionStatus(status).label}</StatusBadge>;

    // The row's other actions: view, flag, trash.
    const renderActions = (submission, showStar = false) => (
      <SubmissionRowActions
        submission={submission}
        onView={handleRowClick}
        onMark={(id, action) => handleBulkMarkStatus([id], action)}
        onRestore={(id) => restoreEntries([id])}
        onTrash={(id) => askTrash([id], id)}
        onDelete={(id) => withNotices(id, { type: 'entries', ids: [id] }, () => setDeleteModal(id))}
        showStar={showStar}
        deleteBusy={noticesBusy === submission.id}
      />
    );

    // Two lines for a narrow pane. Line 1: star, form title, sender, entry
    // number, menu. Line 2: status, add-on badges, received time.
    const renderCompactRow = (submission) => {
      const { name, email } = summarize(submission);
      const sender = name || email || __('Anonymous', 'subtleforms');
      const showsForm = showFormColumn && isVisible('form_title');
      const title = showsForm ? submission.form_title || `#${submission.form_id}` : sender;
      return (
        <div className={clsx('sf-sub-compact', { 'is-unread': isUnreadRow(submission) })}>
          <div className='sf-sub-compact__line'>
            <span className='sf-sub-entry__dot' aria-hidden='true' />
            {renderStar(submission)}
            <span className='sf-sub-compact__text'>
              {renderOpener(submission, 'sf-sub-compact__title', title)}
              {showsForm && (name || email) && (
                <span className='sf-sub-compact__sender' title={sender}>
                  {sender}
                </span>
              )}
            </span>
            <span className='sf-sub-entry__id'>#{submission.id}</span>
            {renderActions(submission)}
          </div>
          <div className='sf-sub-compact__meta'>
            {renderStatus(submission.status)}
            <RowBadges submission={submission} />
            <RelativeTime date={submission.created_at} />
          </div>
        </div>
      );
    };

    // Define table columns
    const allColumns = [
      {
        key: 'id',
        title: COLUMN_LABELS.id,
        render: (id, submission) => {
          const { name, email } = summarize(submission);
          return (
            <span className={clsx('sf-sub-entry', { 'is-unread': isUnreadRow(submission) })}>
              <span className='sf-sub-entry__dot' aria-hidden='true' />
              {renderStar(submission)}
              <span className='sf-sub-entry__text'>
                {renderOpener(submission, 'sf-sub-entry__name', name || email || __('Anonymous', 'subtleforms'))}
                {email && name ? <span className='sf-sub-entry__meta'>{email}</span> : null}
              </span>
              {!isVisible('status') && <RowBadges submission={submission} />}
            </span>
          );
        },
      },
      {
        key: 'number',
        title: COLUMN_LABELS.number,
        sortable: true,
        render: (_, submission) => <span className='sf-sub-entry__id'>#{submission.id}</span>,
      },
      ...(showFormColumn
        ? [
            {
              key: 'form_title',
              title: __('Form', 'subtleforms'),
              render: (formTitle, submission) => (
                <span className='sf-sub-form' title={formTitle || undefined}>
                  {formTitle || `#${submission.form_id}`}
                </span>
              ),
            },
          ]
        : []),
      {
        key: 'status',
        title: __('Status', 'subtleforms'),
        sortable: true,
        render: (status, submission) => (
          <span className='sf-sub-status'>
            {renderStatus(status)}
            <RowBadges submission={submission} />
          </span>
        ),
      },
      ...extColumns().map(({ key, title, component: Cell }) => ({
        key,
        title,
        render: (_, submission) => (
          <SlotItemBoundary>
            <Cell submission={submission} />
          </SlotItemBoundary>
        ),
      })),
      {
        key: 'browser',
        title: __('Browser', 'subtleforms'),
        render: (_, submission) => (
          <span className='sf-sub-muted'>{getBrowserDevice(submission.user_agent).browser}</span>
        ),
      },
      {
        key: 'device',
        title: __('Device', 'subtleforms'),
        render: (_, submission) => (
          <span className='sf-sub-muted'>{getBrowserDevice(submission.user_agent).device}</span>
        ),
      },
      {
        key: 'created_at',
        title: __('Received', 'subtleforms'),
        sortable: true,
        render: (createdAt) => <RelativeTime date={createdAt} />,
      },
      {
        key: 'actions',
        title: null,
        render: (_, submission) => renderActions(submission, !isVisible('id')),
      },
    ];

    // Filter to visible columns (always show actions).
    // A default alone isn't enough: an explicit `visibleColumns={undefined}` from
    // a caller skips the default, and this runs on every render.
    const visible = Array.isArray(visibleColumns) ? visibleColumns : withExtVisible(DEFAULT_VISIBLE);
    const columns = allColumns.filter(
      (col) =>
        col.key === 'actions' ||
        (col.key === 'form_title'
          ? showFormColumn && visible.includes('form_title')
          : visible.includes(col.key))
    );

    if (error && buffer.length === 0) {
      return (
        <div className='sf-submissions-table__error'>
          <InlineNotice status='error'>{error}</InlineNotice>
          <Button variant='primary' onClick={loadFresh}>
            {__('Retry', 'subtleforms')}
          </Button>
        </div>
      );
    }

    // Slice the buffer for the current page (client-side pagination)
    const displayedRows = buffer.slice(
      Math.max(0, (currentPage - 1) * perPage - bufferStart),
      Math.max(0, currentPage * perPage - bufferStart)
    );

    return (
      <ListTable
        wrapperRef={rootRef}
        density={density}
        narrow={narrow}
        notice={
          error && buffer.length > 0 ? (
            <InlineNotice status='error'>
              {error}{' '}
              <Button variant='link' onClick={loadFresh}>
                {__('Retry', 'subtleforms')}
              </Button>
            </InlineNotice>
          ) : null
        }
        columns={columns}
        rows={displayedRows}
        totalItems={totalItems}
        currentPage={currentPage}
        perPage={perPage}
        look='list'
        className={jumping ? 'is-turning-page' : ''}
        sort={{ key: sortBy === 'id' ? 'number' : sortBy, direction: sortDirection }}
        activeRowKey={readingId}
        onSort={handleSort}
        onPageChange={handlePageChange}
        onPerPageChange={handlePerPageChange}
        loading={loading}
        empty={
          <EmptyState
            title={formId ? __('No entries yet', 'subtleforms') : __('No submissions here', 'subtleforms')}
            text={
              formId
                ? __('Publish the form and add it to a page with the Subtle Forms block or its shortcode. Entries appear here as they arrive.', 'subtleforms')
                : searchTerm || fieldValue || processingStatus || dateRange !== 'all'
                  ? __('Entries show up the moment a visitor sends one of your forms. Try another tab or clear the filters.', 'subtleforms')
                  : __('Entries show up the moment a visitor sends one of your forms.', 'subtleforms')
            }
          />
        }
        onRowClick={handleRowClick}
        rowClassName={getRowClassName}
        compact={compact}
        alwaysShowPagination
        virtualize={false}
        renderCompactRow={renderCompactRow}
        selected={selectedSubmissions}
        onSelect={(ids) => {
          setAllMatching(false);
          setSelectedSubmissions(ids);
        }}
        allMatching={allMatching}
        onSelectAllMatching={() => setAllMatching(true)}
        onClearAllMatching={() => setAllMatching(false)}
        bulkActions={withMatching(
          inTrash
            ? [
                {
                  key: 'restore',
                  label: __('Restore', 'subtleforms'),
                  icon: <Icon.Undo size={16} />,
                  onClick: restoreEntries,
                },
                {
                  key: 'delete',
                  label: __('Delete permanently', 'subtleforms'),
                  icon: <Icon.Trash size={16} />,
                  onClick: handleBulkDelete,
                  busy: noticesBusy === 'bulk',
                  isDestructive: true,
                  atEnd: true,
                },
              ]
            : [
                {
                  key: 'read',
                  label: __('Mark read', 'subtleforms'),
                  icon: <Icon.MailOpen size={16} />,
                  onClick: (ids) => handleBulkMarkStatus(ids, 'read'),
                },
                {
                  key: 'unread',
                  inMenu: true,
                  label: __('Mark unread', 'subtleforms'),
                  icon: <Icon.Mail size={16} />,
                  onClick: (ids) => handleBulkMarkStatus(ids, 'unread'),
                },
                {
                  key: 'star',
                  label: __('Star', 'subtleforms'),
                  icon: <Icon.Star size={16} />,
                  onClick: (ids) => handleBulkMarkStatus(ids, 'star'),
                },
                {
                  key: 'unstar',
                  inMenu: true,
                  label: __('Remove star', 'subtleforms'),
                  icon: <Icon.StarOff size={16} />,
                  onClick: (ids) => handleBulkMarkStatus(ids, 'unstar'),
                },
                statusFilter === 'spam'
                  ? {
                      key: 'not-spam',
                      label: __('Not spam', 'subtleforms'),
                      icon: <Icon.Undo size={16} />,
                      onClick: (ids) => handleBulkMarkStatus(ids, 'restore'),
                    }
                  : {
                      key: 'spam',
                      label: __('Mark as spam', 'subtleforms'),
                      icon: <Icon.ShieldAlert size={16} />,
                      onClick: (ids) => handleBulkMarkStatus(ids, 'spam'),
                    },
                {
                  key: 'export',
                  label: __('Export selected (CSV)', 'subtleforms'),
                  icon: <Icon.Download size={16} />,
                  onClick: handleExportSelected,
                },
                {
                  key: 'trash',
                  label: __('Move to Trash', 'subtleforms'),
                  icon: <Icon.Trash size={16} />,
                  onClick: (ids) => askTrash(ids, 'bulk'),
                  busy: noticesBusy === 'bulk',
                  isDestructive: true,
                  atEnd: true,
                },
                {
                  key: 'flagged',
                  label: __('Mark as flagged', 'subtleforms'),
                  inMenu: true,
                  onClick: (ids) => handleBulkMarkStatus(ids, 'flagged'),
                },
              ]
        )}>
      {!!matchConfirm && (
      <ConfirmModal
        onCancel={() => setMatchConfirm(null)}
        notices={matchConfirm === 'spam' ? [] : deleteNotices}
        {...matchConfirmText(matchConfirm)}
        onConfirm={() => runMatch(matchConfirm)}
        destructive
      />
      )}
      {!!trashConfirm && (
      <ConfirmModal
        onCancel={() => setTrashConfirm(null)}
        title={
          trashConfirm.ids.length === 1
            ? __('Move this entry to the Trash?', 'subtleforms')
            : sprintf(
                /* translators: %d: number of entries */
                _n('Move %d entry to the Trash?', 'Move %d entries to the Trash?', trashConfirm.ids.length, 'subtleforms'),
                trashConfirm.ids.length
              )
        }
        message={trashConfirm.notices[0]}
        notices={trashConfirm.notices.slice(1)}
        onConfirm={() => {
          setTrashConfirm(null);
          trashEntries(trashConfirm.ids);
        }}
        confirmLabel={__('Move to Trash', 'subtleforms')}
        destructive
      />
      )}
      {!!bulkDelete && (
      <ConfirmModal
        onCancel={() => setBulkDelete(null)}
        notices={deleteNotices}
        title={__('Delete entries permanently', 'subtleforms')}
        message={sprintf(
          /* translators: %d: number of entries */
          _n(
            'Delete %d entry permanently? Its uploaded files are deleted too. This cannot be undone.',
            'Delete %d entries permanently? Their uploaded files are deleted too. This cannot be undone.',
            bulkDelete?.length || 0,
            'subtleforms'
          ),
          bulkDelete?.length || 0
        )}
        onConfirm={confirmBulkDelete}
        confirmLabel={__('Delete permanently', 'subtleforms')}
        destructive
      />
      )}
      {!!deleteModal && (
      <ConfirmModal
        onCancel={() => setDeleteModal(null)}
        notices={deleteNotices}
        title={__('Delete entry permanently', 'subtleforms')}
        message={__(
          'Delete this entry permanently? Its uploaded files are deleted too. This cannot be undone.',
          'subtleforms'
        )}
        onConfirm={() => handleDelete(deleteModal)}
        confirmLabel={__('Delete permanently', 'subtleforms')}
        destructive
      />
      )}
      </ListTable>
    );
  }
);

export default SubmissionsTable;
