import { useCallback, useEffect, useId, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';
import { readHashParam, writeHashParam } from '../../components/sectionPanel/SectionPanel';
import './section-tabs.scss';

const DOT_LABELS = {
  on: () => __('Active', 'subtleforms'),
  warn: () => __('Needs setup', 'subtleforms'),
  off: () => __('Off', 'subtleforms'),
};

/**
 * A row of tabs with one panel under it. Takes the same items as SectionPanel
 * (`{ id, label, status, order, render }`; `content` works instead of `render`)
 * and keeps the chosen tab in the address hash (`urlParam`) the same way.
 *
 * Public: add-ons reach it as `window.SubtleFormsExtend.SectionTabs`.
 *
 * @param {Object}   props
 * @param {Array}    props.items       Tabs.
 * @param {string}   props.urlParam    Address parameter that holds the chosen tab (default `section`).
 * @param {string[]} props.keepParams  Address parameters kept when another tab is chosen (default `tab`).
 * @param {string}   props.label       Accessible name of the tab list.
 * @param {string}   props.value       Id of the chosen tab. Leave out to follow the address.
 * @param {Function} props.onChange    Called with the id when a tab is chosen.
 * @param {string}   props.className   Extra class on the wrapper.
 */
export default function SectionTabs({ items = [], urlParam = 'section', keepParams = ['tab'], label, value, onChange, className }) {
  const baseId = useId();
  const listRef = useRef(null);
  const ordered = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => (a.item.order ?? 100) - (b.item.order ?? 100) || a.index - b.index)
    .map(({ item }) => item);

  const [own, setOwn] = useState(() => readHashParam(urlParam));
  const wanted = value !== undefined ? value : own;
  const activeId = ordered.some((item) => item.id === wanted) ? wanted : ordered[0]?.id;

  useEffect(() => {
    if (value !== undefined) return undefined;
    const sync = () => setOwn(readHashParam(urlParam));
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [value, urlParam]);

  const choose = useCallback(
    (id) => {
      if (value === undefined) setOwn(id);
      writeHashParam(urlParam, id, keepParams);
      if (onChange) onChange(id);
    },
    [value, urlParam, keepParams, onChange]
  );

  const onKeyDown = (event) => {
    const at = ordered.findIndex((item) => item.id === activeId);
    const rtl = document.documentElement.dir === 'rtl' || getComputedStyle(event.currentTarget).direction === 'rtl';
    const keys = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };
    let next = null;
    if (event.key in keys) next = (at + keys[event.key] + ordered.length) % ordered.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = ordered.length - 1;
    if (next === null) return;
    event.preventDefault();
    choose(ordered[next].id);
    listRef.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  const active = ordered.find((item) => item.id === activeId);
  const tabId = (id) => `${baseId}-tab-${id}`;
  const panelId = (id) => `${baseId}-panel-${id}`;

  return (
    <div className={clsx('sf-section-tabs', className)}>
      <div className='sf-section-tabs__list' role='tablist' aria-label={label || __('Sections', 'subtleforms')} ref={listRef}>
        {ordered.map((item) => {
          const on = item.id === activeId;
          const status = DOT_LABELS[item.status]?.();
          return (
            <button
              key={item.id}
              type='button'
              role='tab'
              id={tabId(item.id)}
              className={clsx('sf-section-tabs__tab', { 'is-active': on })}
              aria-selected={on}
              aria-controls={panelId(item.id)}
              tabIndex={on ? 0 : -1}
              onKeyDown={onKeyDown}
              onClick={() => choose(item.id)}>
              {item.label}
              {status && <span className='screen-reader-text'>{` (${status})`}</span>}
            </button>
          );
        })}
      </div>
      {active && (
        <div className='sf-section-tabs__panel' role='tabpanel' id={panelId(active.id)} aria-labelledby={tabId(active.id)} key={active.id}>
          {typeof active.render === 'function' ? active.render() : active.content ?? null}
        </div>
      )}
    </div>
  );
}
