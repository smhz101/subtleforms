import { useState, useEffect, useRef, useCallback } from '@wordpress/element';
import { Button } from '../components/navigation';
import { useNavigate } from 'react-router-dom';
import { __ } from '@wordpress/i18n';
import Icon from '../ui/Icon';
import AdminShell from '../components/AdminShell';
import TabBar from '../components/TabBar';
import IconAction from '../components/IconAction';
import { ActiveFilters, FilterBar, ListToolbar, SearchInput } from '../ui/kit';
import { goToToolsMigrate } from '../components/ImportOfferModal';
import usePhoneLayout from '../hooks/usePhoneLayout';
import useDebouncedValue from '../hooks/useDebouncedValue';
import { readListAddress, writeListAddress } from '../utils/listAddress';
import { FORM_FILTERS, NO_FORM_FILTERS, formFilterFields, hasFormFilters } from '../utils/formsFilters';
import { getSlotItems } from '../../shared/extend';
import FormsList, { ALL_FORM_COLUMNS, DEFAULT_FORM_VISIBLE, FORM_COLUMN_LABELS } from '../components/FormsList';
import OnboardingWizard from '../components/OnboardingWizard';
import HelpMenu from '../components/HelpMenu';
import { apiGet, apiPost } from '../utils/api';
import { wizardCreateBody } from '../utils/wizardCreate';
import './FormsPage.scss';

const TABS = ['all', 'published', 'draft', 'archived', 'trash'];

export default function FormsPage() {
  const navigate = useNavigate();
  const phone = usePhoneLayout();
  // The tab, search, filters and page live in the address, so a reload or the Back
  // button returns to the same view.
  const [opened] = useState(() => readListAddress(TABS, FORM_FILTERS));
  const [search, setSearch] = useState(opened.search);
  const searchTerm = useDebouncedValue(search.trim());
  const [statusFilter, setStatusFilter] = useState(opened.tab);
  const [filters, setFilters] = useState(opened.filters);
  const [showFilters, setShowFilters] = useState(false);
  const filtered = hasFormFilters(filters);
  const clearFilters = () => setFilters(NO_FORM_FILTERS);
  const [page, setPage] = useState(opened.page);
  useEffect(() => {
    writeListAddress({ tab: statusFilter, search: searchTerm, filters, page }, TABS[0]);
  }, [statusFilter, searchTerm, filters, page]);
  const [showWizard, setShowWizard] = useState(false);
  const [wizardError, setWizardError] = useState('');
  // Per-status counts for the tab bar (Part B10).
  const [statusCounts, setStatusCounts] = useState({});

  const refreshCounts = useCallback(async () => {
    try {
      const { body } = await apiGet('/forms/counts');
      // apiClient unwraps .data, so body is the counts map directly.
      setStatusCounts(body?.data && typeof body.data === 'object' ? body.data : body || {});
    } catch (error) {
      console.error('Failed to load form status counts:', error);
    }
  }, []);

  // Column visibility, persisted to localStorage
  const [visibleColumns, setVisibleColumns] = useState(() => {
    try {
      const saved = localStorage.getItem('sf_forms_visible_cols');
      return saved ? JSON.parse(saved) : DEFAULT_FORM_VISIBLE;
    } catch {
      return DEFAULT_FORM_VISIBLE;
    }
  });
  const [showColPicker, setShowColPicker] = useState(false);
  // A column an add-on brings; no toggle without one.
  const [extraColumn] = getSlotItems('forms.list.column');
  const colPickerRef = useRef(null);

  const toggleColumn = (key) => {
    setVisibleColumns((prev) => {
      const next = prev.includes(key)
        ? prev.filter((k) => k !== key)
        : [...prev, key];
      localStorage.setItem('sf_forms_visible_cols', JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => {
    if (!showColPicker) return;
    const handleClick = (e) => {
      if (colPickerRef.current && !colPickerRef.current.contains(e.target)) {
        setShowColPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showColPicker]);

  useEffect(() => {
    refreshCounts();
  }, [refreshCounts]);

  // The tabs scroll sideways on a phone. Bring the chosen one into sight, also
  // once the counts have made the tabs wider. Only sideways: the page stays put.
  useEffect(() => {
    const tab = document.querySelector('.sf-forms-list [role="tab"][aria-selected="true"]');
    let scroller = tab?.parentElement;
    while (scroller && scroller.scrollWidth <= scroller.clientWidth && !scroller.matches('.sf-forms-list')) {
      scroller = scroller.parentElement;
    }
    if (!scroller || scroller.matches('.sf-forms-list')) return;
    const box = scroller.getBoundingClientRect();
    const at = tab.getBoundingClientRect();
    if (at.left < box.left) {
      scroller.scrollLeft -= box.left - at.left;
    } else if (at.right > box.right) {
      scroller.scrollLeft += at.right - box.right;
    }
  }, [statusFilter, statusCounts]);

  const handleWizardComplete = async (formData) => {
    setWizardError('');
    try {
      const payload = wizardCreateBody(formData);
      const created = await apiPost('/forms', { title: payload.title });
      const id = created.body?.data?.id ?? created.body?.id;
      if (!created.ok || !id) {
        setWizardError(__('The form could not be created. Try again.', 'subtleforms'));
        return;
      }
      if (payload.schema) {
        await apiPost(`/forms/${id}/schema`, { schema: payload.schema });
      }
      setShowWizard(false);
      navigate('/forms/' + id);
    } catch (error) {
      console.error('Failed to create form:', error);
      setWizardError(__('The form could not be created. Try again.', 'subtleforms'));
    }
  };

  const handleWizardDismiss = () => {
    setShowWizard(false);
  };

  // The counts name every status but this one; what is left over is archived.
  const archived = Math.max(
    0,
    (statusCounts.all || 0) - (statusCounts.published || 0) - (statusCounts.draft || 0)
  );
  const tabs = [
    { key: 'all', label: __('All', 'subtleforms'), count: statusCounts.all },
    { key: 'published', label: __('Published', 'subtleforms'), count: statusCounts.published },
    { key: 'draft', label: __('Draft', 'subtleforms'), count: statusCounts.draft },
    (archived > 0 || statusFilter === 'archived') && {
      key: 'archived',
      label: __('Archived', 'subtleforms'),
      count: archived,
    },
    { key: 'trash', label: __('Trash', 'subtleforms'), count: statusCounts.trash },
  ].filter(Boolean);

  const columnChoices = ALL_FORM_COLUMNS.filter((key) => key !== 'performance' || extraColumn);

  const viewMenu = (
    <div
      ref={colPickerRef}
      className='sf-col-picker'
      onKeyDown={(event) => {
        if (event.key === 'Escape' && showColPicker) {
          setShowColPicker(false);
          colPickerRef.current?.querySelector('button')?.focus();
        }
      }}>
      <Button
        variant='secondary'
        onClick={() => setShowColPicker((v) => !v)}
        className='sf-button-height sf-col-picker__toggle'
        aria-expanded={showColPicker}
        title={__('Show/hide columns', 'subtleforms')}>
        <Icon.Columns size={16} />
        <span>{__('View', 'subtleforms')}</span>
        <Icon.ChevronDown size={14} />
      </Button>
      {showColPicker && (
        <div className='sf-col-picker__dropdown'>
          {columnChoices.map((key) => (
            <label key={key} className='sf-col-picker__item'>
              <input
                type='checkbox'
                checked={visibleColumns.includes(key)}
                onChange={() => toggleColumn(key)}
              />
              <span>{(key === 'performance' && extraColumn?.header) || FORM_COLUMN_LABELS[key]}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );

  // On a phone the actions for ticked forms take the place of the search row.
  const renderToolbar = ({ compact, selecting, selectMode, onSelectMode }) => (
    <ListToolbar
      left={<TabBar tabs={tabs} activeTab={statusFilter} onTabChange={setStatusFilter} />}
      right={
        compact && selecting ? null : (
          // The same order as on Submissions: View, Filters, then the search.
          <div className='sf-submissions-actions sf-forms-toolbar'>
            {!compact && viewMenu}
            <Button
              variant='secondary'
              isPressed={showFilters}
              aria-expanded={showFilters}
              icon={<Icon.Sliders size={16} />}
              onClick={() => setShowFilters(!showFilters)}>
              {__('Filters', 'subtleforms')}
              {filtered && <span className='sf-filter-dot' aria-hidden='true' />}
            </Button>
            <SearchInput value={search} onChange={setSearch} placeholder={__('Search forms', 'subtleforms')} />
            {compact && (
              <IconAction
                className='sf-forms-toolbar__select'
                label={__('Select forms', 'subtleforms')}
                icon={<Icon.CheckSquare size={18} />}
                pressed={selectMode}
                onClick={() => onSelectMode(!selectMode)}
              />
            )}
          </div>
        )
      }
    />
  );

  const filterFields = formFilterFields().map((field) => ({
    ...field,
    value: filters[field.id],
    onChange: (value) => setFilters((last) => ({ ...last, [field.id]: value })),
  }));
  const filterBar = showFilters ? (
    <FilterBar
      layout='stacked'
      className='sf-submissions-filters'
      filters={filterFields}
      onClear={filtered ? clearFilters : undefined}
    />
  ) : (
    <ActiveFilters
      items={filterFields
        .filter((field) => field.value)
        .map((field) => ({
          key: field.id,
          label: field.label,
          value: field.options.find((option) => option.value === field.value)?.label,
          onRemove: () => field.onChange(''),
        }))}
      onClear={clearFilters}
    />
  );

  return (
    <>
      <AdminShell
        noScroll={!phone}
        title={__('Forms', 'subtleforms')}
        description={__(
          'Build, publish and manage every form on your site.',
          'subtleforms'
        )}
        actions={
          <>
            <HelpMenu
              onOpenWizard={() => setShowWizard(true)}
              showWizard={true}
            />
            <Button
              variant='primary'
              icon={<Icon.Plus size={16} />}
              onClick={() => {
                navigate('/forms/new');
              }}>
              {__('New form', 'subtleforms')}
            </Button>
          </>
        }>
        <FormsList
          searchTerm={searchTerm}
          statusFilter={statusFilter}
          filters={filters}
          filterBar={filterBar}
          onClearFilters={clearFilters}
          visibleColumns={visibleColumns}
          initialPage={opened.page}
          onPage={setPage}
          onFormsChanged={refreshCounts}
          toolbar={renderToolbar}
          onNewForm={() => navigate('/forms/new')}
          onImport={() => goToToolsMigrate(navigate)}
          onClearSearch={() => setSearch('')}
          onSearchAll={() => setStatusFilter('all')}
        />
      </AdminShell>

      {showWizard && (
        <OnboardingWizard
          onComplete={handleWizardComplete}
          onDismiss={handleWizardDismiss}
          createError={wizardError}
        />
      )}
    </>
  );
}
