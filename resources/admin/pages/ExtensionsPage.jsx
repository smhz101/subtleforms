/**
 * Extensions: what each plan adds to SubtleForms, as cards with search,
 * tabs (Discover, All extensions, My plan) and plan and category chips.
 */
import { useMemo, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { SearchControl } from '@wordpress/components';
import { Button } from '../ui/controls';
import AdminShell from '../components/AdminShell';
import ExtensionCard from '../components/extensions/ExtensionCard';
import Icon from '../ui/Icon';
import SectionTabs from '../ui/navigation/SectionTabs';
import { EmptyState } from '../ui/loading/EmptyState';
import { readHashParam, writeHashParam } from '../components/sectionPanel/SectionPanel';
import {
  PLANS,
  getPlanLabels,
  getCategoryBlurbs,
  matchesQuery,
  recommend,
  sortEntries,
} from '../components/extensions/catalog';
import { useExtensions } from '../data';
import './ExtensionsPage.scss';

const TAB_KEY = 'subtleforms_extensions_tab';
const TABS = ['discover', 'all', 'plan'];

/** The tab in the address (#view=all), else the one used last. */
function readTab() {
  const asked = readHashParam('view');
  if (TABS.includes(asked)) {
    return asked;
  }
  try {
    const tab = window.localStorage.getItem(TAB_KEY);
    return TABS.includes(tab) ? tab : 'discover';
  } catch (e) {
    return 'discover';
  }
}

function Grid({ entries, onChanged }) {
  return (
    <div className='sf-ext-grid'>
      {entries.map((entry) => (
        <ExtensionCard key={entry.slug} entry={entry} onChanged={onChanged} />
      ))}
    </div>
  );
}

function Section({ title, blurb, children, onSeeAll }) {
  return (
    <section className='sf-ext-section'>
      <div className='sf-ext-section__head'>
        <div>
          <h2 className='sf-ext-section__title'>{title}</h2>
          {blurb ? <p className='sf-ext-section__blurb'>{blurb}</p> : null}
        </div>
        {onSeeAll ? (
          <Button variant='link' onClick={onSeeAll}>
            {__('See all', 'subtleforms')}
          </Button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export default function ExtensionsPage() {
  const { data, isLoading, error, refetch } = useExtensions();
  const [tab, setTabState] = useState(readTab);
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState('all');
  const [category, setCategory] = useState('all');
  const chipsRef = useRef(null);

  const entries = useMemo(() => data?.entries || [], [data]);
  const categories = useMemo(() => data?.categories || [], [data]);
  const planLabels = getPlanLabels();
  const blurbs = getCategoryBlurbs();
  const onChanged = () => refetch();

  const setTab = (next) => {
    setTabState(next);
    try {
      window.localStorage.setItem(TAB_KEY, next);
    } catch (e) {
      // Remembering the tab is optional.
    }
  };

  const found = useMemo(() => entries.filter((e) => matchesQuery(e, query)), [entries, query]);
  const searching = query.trim() !== '';

  const seeAll = (id) => {
    setPlan('all');
    setCategory(id);
    setTab('all');
    // The tab row writes the address only for its own clicks.
    writeHashParam('view', 'all', ['tab']);
  };

  const empty = (
    <EmptyState
      icon={<Icon.Search size={20} aria-hidden='true' />}
      title={sprintf(/* translators: %s: the search text. */ __('No extensions match "%s".', 'subtleforms'), query.trim())}
      action
      actionLabel={__('Clear search', 'subtleforms')}
      onAction={() => setQuery('')}
    />
  );

  // The empty state has an h3, so the tab gets a hidden h2 above it.
  const noneFound = (label) => (
    <>
      <h2 className='screen-reader-text'>{label}</h2>
      {empty}
    </>
  );

  const renderDiscover = () => {
    const picks = recommend(found, !!data?.wooActive);
    return (
      <>
        {picks.length ? (
          <Section title={__('Recommended for this site', 'subtleforms')}>
            <Grid entries={picks} onChanged={onChanged} />
          </Section>
        ) : null}
        {categories.map((cat) => {
          const list = sortEntries(found.filter((e) => e.category === cat.id));
          if (!list.length) {
            return null;
          }
          return (
            <Section
              key={cat.id}
              title={cat.label}
              blurb={blurbs[cat.id]}
              onSeeAll={() => seeAll(cat.id)}>
              <Grid entries={list.slice(0, 3)} onChanged={onChanged} />
            </Section>
          );
        })}
      </>
    );
  };

  const chip = (key, label, active, onClick) => (
    <button
      key={key}
      type='button'
      className={`sf-ext-chip${active ? ' is-active' : ''}`}
      aria-pressed={active}
      onClick={onClick}>
      {label}
    </button>
  );

  const renderAll = () => {
    const list = sortEntries(
      found.filter(
        (e) => (plan === 'all' || e.plan === plan) && (category === 'all' || e.category === category)
      )
    );
    return (
      <>
        <h2 className='screen-reader-text'>{__('All extensions', 'subtleforms')}</h2>
        <div className='sf-ext-chips'>
          <div className='sf-ext-chips__row' ref={chipsRef} role='group' aria-label={__('Filter extensions', 'subtleforms')}>
            {chip('all', __('All', 'subtleforms'), plan === 'all' && category === 'all', () => {
              setPlan('all');
              setCategory('all');
            })}
            {PLANS.map((p) => chip(`plan-${p}`, planLabels[p], plan === p, () => setPlan(plan === p ? 'all' : p)))}
            {categories.map((c) => chip(`cat-${c.id}`, c.label, category === c.id, () => setCategory(category === c.id ? 'all' : c.id)))}
          </div>
          <button
            type='button'
            className='sf-ext-chips__more'
            aria-label={__('Show more filters', 'subtleforms')}
            onClick={() => chipsRef.current?.scrollBy?.({ left: 200, behavior: 'smooth' })}>
            <Icon.Right size={16} aria-hidden='true' />
          </button>
        </div>
        {list.length ? (
          <Grid entries={list} onChanged={onChanged} />
        ) : searching ? (
          empty
        ) : (
          <EmptyState
            icon={<Icon.Search size={20} aria-hidden='true' />}
            title={__('No extensions match these filters.', 'subtleforms')}
            action
            actionLabel={__('Clear filters', 'subtleforms')}
            onAction={() => {
              setPlan('all');
              setCategory('all');
            }}
          />
        )}
      </>
    );
  };

  const renderPlan = () => {
    if (!data?.hasAddon) {
      const included = entries.filter((e) => e.status === 'included');
      return (
        <div className='sf-ext-empty sf-ext-empty--plan'>
          <h2 className='sf-ext-section__title'>{__('You are using the free plugin.', 'subtleforms')}</h2>
          {included.length ? (
            <>
              <p>{__('These integrations are included:', 'subtleforms')}</p>
              <ul>
                {included.map((e) => (
                  <li key={e.slug}>{e.title}</li>
                ))}
              </ul>
            </>
          ) : null}
          <Button variant='primary' href={entries.find((e) => e.action?.kind === 'plans')?.action.url} target='_blank' rel='noopener noreferrer'>
            {__('See plans', 'subtleforms')}
          </Button>
        </div>
      );
    }
    if (searching && !found.length) {
      return noneFound(__('My plan', 'subtleforms'));
    }
    // Installed but inactive extensions sit with the ones ready to install,
    // so their Activate button stays reachable.
    const groups = [
      [['active'], __('Active', 'subtleforms')],
      [['available', 'installed'], __('Ready to install or activate', 'subtleforms')],
      [['update'], __('Updates', 'subtleforms')],
    ];
    const shown = groups
      .map(([statuses, label]) => [label, sortEntries(found.filter((e) => statuses.includes(e.status)))])
      .filter(([, list]) => list.length);
    if (!shown.length) {
      return (
        <>
          <h2 className='screen-reader-text'>{__('My plan', 'subtleforms')}</h2>
          <EmptyState title={__('Nothing to show here yet.', 'subtleforms')} />
        </>
      );
    }
    return shown.map(([label, list]) => (
      <Section key={label} title={`${label} (${list.length})`}>
        <Grid entries={list} onChanged={onChanged} />
      </Section>
    ));
  };

  const none = searching && !found.length;
  const tabs = [
    { id: 'discover', label: __('Discover', 'subtleforms'), render: () => (none ? noneFound(__('Discover', 'subtleforms')) : renderDiscover()) },
    { id: 'all', label: __('All extensions', 'subtleforms'), render: () => (none ? noneFound(__('All extensions', 'subtleforms')) : renderAll()) },
    { id: 'plan', label: __('My plan', 'subtleforms'), render: renderPlan },
  ];

  return (
    <AdminShell
      title={__('Extensions', 'subtleforms')}
      description={__('Add what this site needs to Subtle Forms.', 'subtleforms')}
      isLoading={isLoading}
      error={error ? error.message || __('Could not load the extensions.', 'subtleforms') : null}>
      <div className='sf-ext-page'>
        <div className='sf-ext-search'>
          <SearchControl
            value={query}
            onChange={setQuery}
            placeholder={__('Search extensions', 'subtleforms')}
            label={__('Search extensions', 'subtleforms')}
            __nextHasNoMarginBottom
            size='compact'
          />
        </div>
        <SectionTabs items={tabs} value={tab} onChange={setTab} urlParam='view' label={__('Extensions views', 'subtleforms')} className='sf-ext-tabs' />
      </div>
    </AdminShell>
  );
}
