import { useState, useRef, useEffect, useCallback, Suspense } from '@wordpress/element';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/navigation';
import { __ } from '@wordpress/i18n';
import AdminShell from '../components/AdminShell';
import TabBar from '../components/TabBar';
import { extColumns, isExtKey, withExtVisible, readHiddenExt, saveHiddenExt } from '../utils/submissionExtColumns';
import { readVisibleColumns, saveVisibleColumns } from '../utils/submissionColumns';
import SubmissionsTable, { ALL_COLUMNS, DEFAULT_VISIBLE, COLUMN_LABELS } from '../components/SubmissionsTable';
import useRealTimeUpdates from '../hooks/useRealTimeUpdates';
import { Icon } from '../ui';
import { SplitPanel, SearchInput, IconButton, ListToolbar, FilterBar, ActiveFilters } from '../ui/kit';
import { apiPost } from '../utils/api';
import { useFormTitles, useSettings } from '../data';
import { formFilterOptions } from '../utils/formFilterOptions';
import { deletesPermanently } from '../utils/deleteBehavior';
import { tabsFor } from '../utils/tabCounts';
import { isOn } from '../utils/isOn';
import { buildInboxTabs, tabFromParams } from '../utils/inboxTabs';
import { getSlotItems } from '../../shared/extend';
import { SlotItemBoundary } from '../components/ExtensionSlot';
import lazyWithRetry from '../utils/lazyWithRetry';
import { noticeDialog } from '../utils/confirmDialog';
import { startCsvDownload } from '../utils/csvExport';
import './SubmissionsPage.scss';

const SubmissionDetailPage = lazyWithRetry(
  () => import(/* webpackChunkName: "page-submission-detail" */ './SubmissionDetailPage')
);

function readInboxView() {
  const view = window.subtleformsAdmin?.submissionsView || {};
  const site = view.site || { density: 'default', reading_pane: 'right' };
  return {
    density: view.density || site.density || 'default',
    reading_pane: view.reading_pane || site.reading_pane || 'right',
    personal: !!view.personal,
    site,
  };
}

/** Date ranges a link can ask for (the Date Range filter's values). */
const DATE_RANGES = ['today', '7days', '30days', '3months'];

export default function SubmissionsPage({ formId }) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const searchTimerRef = useRef(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedFormId, setSelectedFormId] = useState(formId || 'all');
  const [dateRange, setDateRange] = useState('all');
  const [fieldValue, setFieldValue] = useState('');
  const [debouncedFieldValue, setDebouncedFieldValue] = useState('');
  const fieldValueTimerRef = useRef(null);
  const [processingStatus, setProcessingStatus] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [exporting, setExporting] = useState(false);
  const submissionsTableRef = useRef(null);

  // Column visibility, persisted to localStorage (domain-scoped, survives logout)
  const [visibleColumns, setVisibleColumns] = useState(() => readVisibleColumns(DEFAULT_VISIBLE));
  const [hiddenExt, setHiddenExt] = useState(readHiddenExt);
  const [showColPicker, setShowColPicker] = useState(false);
  const colPickerRef = useRef(null);
  const gearRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryKey = searchParams.toString();
  const [view, setView] = useState(readInboxView);
  const [gearOpen, setGearOpen] = useState(false);
  const [gearError, setGearError] = useState('');
  const [gearSaving, setGearSaving] = useState(false);
  const split = view.reading_pane !== 'off';

  // Tab and search live in the URL so a reload keeps the filtered list.
  useEffect(() => {
    // ?unread=1 (a link from before the Unread tab) is the Unread tab; the
    // old "new" tab is too.
    const rawTab = searchParams.get('tab') || 'all';
    const tab = tabFromParams(searchParams);
    if (tab !== rawTab || searchParams.has('unread')) {
      setSearchParams((current) => {
        const params = new URLSearchParams(current);
        params.delete('unread');
        if (tab === 'all') {
          params.delete('tab');
        } else {
          params.set('tab', tab);
        }
        return params;
      }, { replace: true });
    }
    const q = searchParams.get('search') || '';
    // A date range a link can set (Dashboard tiles).
    const linkedRange = searchParams.get('range');
    if (DATE_RANGES.includes(linkedRange)) {
      setDateRange(linkedRange);
      setShowFilters(true);
    }
    setStatusFilter(tab);
    setSearch(q);
    setDebouncedSearch(q);
    if (split) {
      const id = parseInt(searchParams.get('submission_id') || '', 10);
      setOpenId(id > 0 ? id : null);
    }
    // queryKey changes when the URL does, including browser Back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, split]);
  const [openId, setOpenId] = useState(() => {
    if (readInboxView().reading_pane === 'off') {
      return null;
    }
    const id = parseInt(searchParams.get('submission_id') || '', 10);
    return id > 0 ? id : null;
  });
  const [neighbors, setNeighbors] = useState({ hasPrev: false, hasNext: false });
  const onNeighbors = useCallback((next) => {
    setNeighbors((prev) =>
      prev.hasPrev === next.hasPrev && prev.hasNext === next.hasNext ? prev : next
    );
  }, []);

  const toggleColumn = (key) => {
    if (isExtKey(key)) {
      setHiddenExt((prev) => {
        const next = prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key];
        saveHiddenExt(next);
        return next;
      });
      return;
    }
    setVisibleColumns((prev) => {
      const next = prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key];
      saveVisibleColumns(next);
      return next;
    });
  };

  // Close column picker on outside click
  useEffect(() => {
    if (!showColPicker) return;
    const handle = (e) => {
      if (colPickerRef.current && !colPickerRef.current.contains(e.target)) {
        setShowColPicker(false);
      }
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [showColPicker]);

  useEffect(() => {
    if (!gearOpen) return;
    const handle = (e) => {
      if (gearRef.current && !gearRef.current.contains(e.target)) {
        setGearOpen(false);
      }
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [gearOpen]);

  const rememberView = (saved) => {
    const next = {
      density: saved?.density || 'default',
      reading_pane: saved?.reading_pane || 'right',
      personal: !!saved?.personal,
      site: saved?.site || view.site,
    };
    setView(next);
    if (window.subtleformsAdmin) {
      window.subtleformsAdmin.submissionsView = next;
    }
    if (next.reading_pane === 'off' && openId) {
      const formQuery = searchParams.get('form_id');
      navigate(`/submissions/${openId}${formQuery ? `?form_id=${formQuery}` : ''}`);
    }
  };

  const saveView = async (patch) => {
    const previous = view;
    const choice = {
      density: patch.density || view.density,
      reading_pane: patch.reading_pane || view.reading_pane,
    };
    const leaving = choice.reading_pane === 'off' && openId;
    if (!leaving) {
      setView({ ...view, ...choice, personal: true });
    }
    setGearSaving(true);
    setGearError('');
    const { ok, body } = await apiPost('/settings/inbox-view', choice);
    setGearSaving(false);
    if (!ok) {
      if (!leaving) {
        setView(previous);
      }
      setGearError(body?.error?.message || __('The display options could not be saved.', 'subtleforms'));
      return;
    }
    rememberView(body?.data);
  };

  const useSiteDefault = async () => {
    setGearSaving(true);
    setGearError('');
    const { ok, body } = await apiPost('/settings/inbox-view', { reset: true });
    setGearSaving(false);
    if (!ok) {
      setGearError(body?.error?.message || __('The display options could not be saved.', 'subtleforms'));
      return;
    }
    rememberView(body?.data);
  };

  const selectEntry = (id) => {
    setOpenId(id);
    const next = new URLSearchParams(searchParams);
    next.set('submission_id', String(id));
    if (statusFilter && statusFilter !== 'all') {
      next.set('tab', statusFilter);
    }
    if (debouncedSearch) {
      next.set('search', debouncedSearch);
    }
    setSearchParams(next);
  };

  const closePane = () => {
    setOpenId(null);
    // Entries opened on the Unread tab were marked read and stayed in place
    // while open. Now that the pane is closed, they leave the list.
    if (statusFilter === 'unread') {
      submissionsTableRef.current?.refreshData?.();
    }
    const next = new URLSearchParams(searchParams);
    next.delete('submission_id');
    setSearchParams(next, { replace: true });
  };

  const browseEntry = async (direction) => {
    const result = await submissionsTableRef.current?.step?.(openId, direction);
    if (result?.id) {
      selectEntry(result.id);
    }
  };

  // The names fill the form filter only; the table rows carry their own form
  // title. So ask for them once the filter bar is open or a form is picked.
  const { data: formsData = [] } = useFormTitles({ enabled: !formId && (showFilters || selectedFormId !== 'all') });

  // Real-time updates for live badge and table refresh
  const countFormId = selectedFormId !== 'all' ? selectedFormId : (formId || '');
  const { counts, adjustCounts } = useRealTimeUpdates({
    formId: countFormId || undefined,
    pollInterval: 30000, // Poll every 30 seconds
    enabled: true,
    onUnreadCountChange: (newCount, previousCount) => {
      // Update browser title badge if on submissions page
      if (document.title.includes('Submissions')) {
        document.title = document.title.replace(/\(\d+\)/, '');
        if (newCount > 0) {
          document.title = `(${newCount}) ${document.title}`;
        }
      }
    },
    onSubmissionsUpdate: () => {
      // Refresh the submissions table when changes detected
      if (
        submissionsTableRef.current &&
        submissionsTableRef.current.refreshData
      ) {
        submissionsTableRef.current.refreshData();
      }
    },
  });

  const forms = Array.isArray(formsData) ? formsData : [];
  const { data: siteSettings } = useSettings();
  const hardDelete = deletesPermanently(siteSettings?.delete_behavior, false);

  // An entry changed in the entry pane: the tab counts move at once, and the
  // row in the list follows. A row that left the Trash (or went into it)
  // leaves this list.
  const entryUpdated = (before, after) => {
    const next = after && after.status === 'trash' && hardDelete && before?.status !== 'trash' ? null : after;
    adjustCounts([{ before, after: next }]);
    const table = submissionsTableRef.current;
    if (!table || !before) {
      return;
    }
    const wasTrashed = tabsFor(before).includes('trash');
    const isTrashed = tabsFor(next).includes('trash');
    if (!next || wasTrashed !== isTrashed) {
      table.removeEntry?.(before.id);
    } else {
      table.patchEntry?.(before.id, {
        is_read: next.is_read,
        starred: next.starred,
        status: next.status,
      });
    }
  };

  // The star of the open entry changed in the list: the panel follows.
  const [listPatch, setListPatch] = useState(null);
  const entriesChanged = (changes) => {
    adjustCounts(changes);
    const open = (changes || []).find((change) => change.after && String(change.before?.id) === String(openId));
    if (open && isOn(open.after.starred) !== isOn(open.before.starred)) {
      setListPatch({ id: open.before.id, patch: { starred: isOn(open.after.starred) ? 1 : 0 } });
    }
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setDebouncedSearch(value);
      setSearchParams((current) => {
        const params = new URLSearchParams(current);
        if (value) {
          params.set('search', value);
        } else {
          params.delete('search');
        }
        return params;
      }, { replace: true });
    }, 300);
  };

  const handleFieldValueChange = (value) => {
    setFieldValue(value);
    clearTimeout(fieldValueTimerRef.current);
    fieldValueTimerRef.current = setTimeout(() => {
      setDebouncedFieldValue(value);
    }, 400);
  };

  const title = formId
    ? __('Form submissions', 'subtleforms')
    : __('Submissions', 'subtleforms');

  const tabLabels = {
    all: __('All', 'subtleforms'),
    unread: __('Unread', 'subtleforms'),
    read: __('Read', 'subtleforms'),
    spam: __('Spam', 'subtleforms'),
    starred: __('Starred', 'subtleforms'),
    flagged: __('Flagged', 'subtleforms'),
    trash: __('Trash', 'subtleforms'),
  };
  // Tabs add-ons add after Trash (slot submissions.views); #view=<id> opens one.
  const extViews = getSlotItems('submissions.views');
  const activeView = extViews.find((item) => item.id === searchParams.get('view')) || null;
  const tabs = [
    ...buildInboxTabs(counts, (key) => tabLabels[key]),
    ...extViews.map((item) => ({ key: `view:${item.id}`, label: item.label || item.id, count: item.count > 0 ? item.count : undefined })),
  ];

  const dateRangeOptions = [
    { label: __('All time', 'subtleforms'), value: 'all' },
    { label: __('Today', 'subtleforms'), value: 'today' },
    { label: __('Last 7 days', 'subtleforms'), value: '7days' },
    { label: __('Last 30 days', 'subtleforms'), value: '30days' },
    { label: __('Last 3 months', 'subtleforms'), value: '3months' },
  ];

  const hasActiveFilters =
    search ||
    statusFilter !== 'all' ||
    selectedFormId !== 'all' ||
    dateRange !== 'all' ||
    fieldValue ||
    processingStatus;

  // A date range a link set stays in the address until the person changes or
  // clears it, so opening an entry does not bring it back.
  const dropLinkedParams = (...keys) => {
    if (!keys.some((key) => searchParams.has(key))) {
      return;
    }
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      keys.forEach((key) => params.delete(key));
      return params;
    }, { replace: true });
  };

  const changeDateRange = (value) => {
    setDateRange(value);
    dropLinkedParams('range');
  };

  const clearFilters = () => {
    clearTimeout(searchTimerRef.current);
    clearTimeout(fieldValueTimerRef.current);
    dropLinkedParams('range', 'tab', 'search');
    setSearch('');
    setStatusFilter('all');
    setSelectedFormId(formId || 'all');
    setDateRange('all');
    setFieldValue('');
    setDebouncedFieldValue('');
    setProcessingStatus('');
  };

  const filters = [
    {
      id: 'form',
      type: 'combobox',
      label: __('Form', 'subtleforms'),
      value: selectedFormId,
      options: formFilterOptions(forms, selectedFormId),
      onChange: (value) => setSelectedFormId(value || 'all'),
      reset: () => setSelectedFormId('all'),
      isActive: selectedFormId !== 'all',
      width: 220,
      className: 'sf-form-filter',
    },
    {
      id: 'range',
      label: __('Date Range', 'subtleforms'),
      value: dateRange,
      options: dateRangeOptions,
      onChange: changeDateRange,
      reset: () => changeDateRange('all'),
      isActive: dateRange !== 'all',
      width: 160,
    },
    {
      id: 'result',
      label: __('Result', 'subtleforms'),
      value: processingStatus,
      options: [
        { label: __('All results', 'subtleforms'), value: '' },
        { label: __('Completed', 'subtleforms'), value: 'completed' },
        { label: __('Failed', 'subtleforms'), value: 'failed' },
        { label: __('Awaiting Payment', 'subtleforms'), value: 'payment_pending' },
        { label: __('Processing', 'subtleforms'), value: 'processing' },
        { label: __('Preview (test entries)', 'subtleforms'), value: 'preview' },
      ],
      onChange: setProcessingStatus,
      reset: () => setProcessingStatus(''),
      isActive: !!processingStatus,
      width: 190,
    },
    {
      id: 'field',
      type: 'text',
      label: __('Search responses', 'subtleforms'),
      value: fieldValue,
      onChange: handleFieldValueChange,
      reset: () => {
        clearTimeout(fieldValueTimerRef.current);
        setFieldValue('');
        setDebouncedFieldValue('');
      },
      isActive: !!fieldValue,
      placeholder: __('e.g. john@example.com', 'subtleforms'),
      width: 220,
    },
  ].map(({ reset, isActive, ...filter }) => ({ filter, reset, isActive }));
  const activeFilters = filters
    .filter((item) => item.isActive)
    .map(({ filter, reset }) => ({
      key: filter.id,
      label: filter.label,
      value: filter.options?.find((option) => String(option.value) === String(filter.value))?.label ?? filter.value,
      onRemove: reset,
    }));

  // The server streams the file; the browser saves it as it arrives (2.8.1).
  // The list already knows how many entries match, so a filter with none says
  // so here instead of starting a download that would fail.
  const exportSubmissions = async () => {
    setExporting(true);
    const table = submissionsTableRef.current;
    // An unknown count with a loaded, empty table is an empty export too.
    const known = table?.matchCount?.() ?? null;
    const total = known === null && table?.isEmpty?.() ? 0 : known;
    const outcome = await startCsvDownload(
      {
        form_id: selectedFormId !== 'all' ? parseInt(selectedFormId) : null,
        status: statusFilter !== 'all' ? statusFilter : null,
        processing_status: processingStatus || null,
        search: search || null,
        range: dateRange !== 'all' ? dateRange : null,
      },
      { total }
    );
    if (outcome === 'started') {
      // The download runs outside the page, so there is nothing to wait for.
      setTimeout(() => setExporting(false), 1500);
      return;
    }
    // Nothing was started: the button is free again before the notice opens.
    setExporting(false);
    if (outcome === 'empty') {
      await noticeDialog({
        title: __('Export CSV', 'subtleforms'),
        message: __('Nothing to export for these filters.', 'subtleforms'),
      });
    } else {
      await noticeDialog({ message: __('Failed to export submissions', 'subtleforms') });
    }
  };

  return (
    <AdminShell
      title={title}
      description={__(
        'Every entry from every form. Open one to read it, reply, or see what happened after it was sent.',
        'subtleforms'
      )}
      noScroll={split}
      actions={
        <>
          {!activeView && (
            <Button
              variant='secondary'
              onClick={exportSubmissions}
              disabled={exporting}
              icon={<Icon.DownloadCloud size={16} />}>
              {exporting
                ? __('Exporting…', 'subtleforms')
                : __('Export CSV', 'subtleforms')}
            </Button>
          )}
          <div className='sf-sub-gear' ref={gearRef}>
            <IconButton
              icon={<Icon.Settings size={16} />}
              variant='secondary'
              className='sf-sub-gear__toggle'
              label={__('Display options', 'subtleforms')}
              expanded={gearOpen}
              onClick={() => setGearOpen((open) => !open)}
            />
            {gearOpen && (
              <div className='sf-sub-gear__panel'>
                <p className='sf-sub-gear__label' id='sf-density-label'>
                  {__('Density', 'subtleforms')}
                </p>
                <div className='sf-sub-gear__choices' role='radiogroup' aria-labelledby='sf-density-label'>
                  {[
                    ['comfortable', __('Comfortable', 'subtleforms')],
                    ['default', __('Default', 'subtleforms')],
                    ['compact', __('Compact', 'subtleforms')],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      type='button'
                      role='radio'
                      aria-checked={view.density === value}
                      className={`sf-sub-gear__choice${view.density === value ? ' is-selected' : ''}`}
                      disabled={gearSaving}
                      onClick={() => saveView({ density: value })}>
                      {label}
                    </button>
                  ))}
                </div>
                <p className='sf-sub-gear__label' id='sf-pane-label'>
                  {__('Reading pane', 'subtleforms')}
                </p>
                <div className='sf-sub-gear__radios' role='radiogroup' aria-labelledby='sf-pane-label'>
                  {[
                    ['right', __('Right of inbox', 'subtleforms')],
                    ['below', __('Below inbox', 'subtleforms')],
                    ['off', __('No split', 'subtleforms')],
                  ].map(([value, label]) => (
                    <label key={value} className='sf-sub-gear__radio'>
                      <input
                        type='radio'
                        name='sf-reading-pane'
                        value={value}
                        checked={view.reading_pane === value}
                        disabled={gearSaving}
                        onChange={() => saveView({ reading_pane: value })}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
                {view.personal && (
                  <Button
                    variant='link'
                    className='sf-sub-gear__reset'
                    disabled={gearSaving}
                    onClick={useSiteDefault}>
                    {__('Use site default', 'subtleforms')}
                  </Button>
                )}
                <p className='sf-sub-gear__note'>
                  {view.personal
                    ? __('Saved for your account. Site defaults are in Settings → General.', 'subtleforms')
                    : __('Using the site default. A choice here is saved for your account.', 'subtleforms')}
                </p>
                {gearError && <p className='sf-sub-gear__error'>{gearError}</p>}
              </div>
            )}
          </div>
        </>
      }>
      <div className='sf-list-card'>
        <ListToolbar
          left={
            <TabBar
              tabs={tabs}
              activeTab={activeView ? `view:${activeView.id}` : statusFilter}
              onTabChange={(key) => {
                const viewId = key.startsWith('view:') ? key.slice(5) : '';
                if (!viewId) setStatusFilter(key);
                setSearchParams((current) => {
                  const params = new URLSearchParams(current);
                  params.delete('view');
                  if (viewId) {
                    params.set('view', viewId);
                    params.delete('tab');
                    params.delete('submission_id');
                  } else if (!key || key === 'all') {
                    params.delete('tab');
                  } else {
                    params.set('tab', key);
                  }
                  return params;
                }, { replace: true });
              }}
            />
          }
          right={
            activeView ? null : (
              <div className='sf-submissions-actions'>
                <div ref={colPickerRef} className='sf-col-picker'>
                  <Button
                    variant='secondary'
                    onClick={() => setShowColPicker((v) => !v)}
                    className='sf-button-height sf-col-picker__toggle'
                    title={__('Show/hide columns', 'subtleforms')}>
                    <Icon.Columns size={16} />
                    <span>{__('View', 'subtleforms')}</span>
                    <Icon.ChevronDown size={14} />
                  </Button>
                  {showColPicker && (
                    <div className='sf-col-picker__dropdown'>
                      {[
                        ...ALL_COLUMNS.filter((k) => k !== 'actions').map((key) => ({ key, label: COLUMN_LABELS[key] || key })),
                        ...extColumns().map((c) => ({ key: c.key, label: c.title })),
                      ].map(({ key, label }) => (
                        <label key={key} className='sf-col-picker__item'>
                          <input
                            type='checkbox'
                            checked={withExtVisible(visibleColumns, hiddenExt).includes(key)}
                            onChange={() => toggleColumn(key)}
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                {!formId && (
                  <Button
                    variant='secondary'
                    isPressed={showFilters}
                    aria-expanded={showFilters}
                    icon={<Icon.Sliders size={16} />}
                    onClick={() => setShowFilters(!showFilters)}>
                    {__('Filters', 'subtleforms')}
                    {hasActiveFilters && <span className='sf-filter-dot' aria-hidden='true' />}
                  </Button>
                )}
                <SearchInput
                  value={search}
                  onChange={handleSearchChange}
                  placeholder={__('Search submissions', 'subtleforms')}
                />
              </div>
            )
          }
        />
        {!formId && !activeView && showFilters && (
          <FilterBar
            layout='stacked'
            className='sf-submissions-filters'
            filters={filters.map((item) => item.filter)}
            onClear={hasActiveFilters ? clearFilters : undefined}
          />
        )}
        {!formId && !activeView && !showFilters && <ActiveFilters items={activeFilters} onClear={clearFilters} />}

        {activeView ? (
          <SlotItemBoundary>
            <activeView.component />
          </SlotItemBoundary>
        ) : (
        <SplitPanel
          position={view.reading_pane}
          open={!!openId}
          list={
            <SubmissionsTable
              ref={submissionsTableRef}
              formId={selectedFormId !== 'all' ? parseInt(selectedFormId) : formId}
              showFormColumn={!formId && selectedFormId === 'all'}
              searchTerm={debouncedSearch}
              statusFilter={statusFilter}
              dateRange={dateRange}
              fieldValue={debouncedFieldValue}
              processingStatus={processingStatus}
              visibleColumns={withExtVisible(visibleColumns, hiddenExt)}
              density={view.density}
              readingId={split ? openId : null}
              onNeighbors={split ? onNeighbors : null}
              onEntriesChanged={entriesChanged}
              onRowClick={(submission) => {
                if (!split) {
                  const params = new URLSearchParams(searchParams);
                  params.delete('submission_id');
                  navigate(`/submissions/${submission.id}${params.toString() ? `?${params}` : ''}`);
                  return;
                }
                selectEntry(submission.id);
              }}
            />
          }>
          <Suspense
            fallback={
              <div className='sf-inbox-entry sf-inbox-entry--state' role='status'>
                {__('Loading submission…', 'subtleforms')}
              </div>
            }>
            <SubmissionDetailPage
              embedded
              submissionId={openId}
              formId={selectedFormId !== 'all' ? parseInt(selectedFormId, 10) : formId}
              onBack={closePane}
              onEntryChanged={() => submissionsTableRef.current?.removeEntry?.(openId)}
              onEntryUpdated={entryUpdated}
              listPatch={listPatch}
              onBrowse={{
                hasPrev: neighbors.hasPrev,
                hasNext: neighbors.hasNext,
                onPrev: () => browseEntry('prev'),
                onNext: () => browseEntry('next'),
              }}
            />
          </Suspense>
        </SplitPanel>
        )}
      </div>
    </AdminShell>
  );
}
