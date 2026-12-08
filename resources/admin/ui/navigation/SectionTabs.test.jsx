/**
 * SectionTabs: a WAI-ARIA tab list that keeps the chosen tab in the address.
 */
import { act } from 'react';
import { createRoot } from '@wordpress/element';
import SectionTabs from './SectionTabs';
import { exposeSectionPanel } from '../../components/sectionPanel/expose';

global.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

async function mount(node) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(node));
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  window.location.hash = '';
});

const ITEMS = [
  { id: 'one', label: 'One', order: 10, render: () => <p className='body-one'>Body one</p> },
  { id: 'two', label: 'Two', order: 20, status: 'warn', render: () => <p className='body-two'>Body two</p> },
  { id: 'three', label: 'Three', order: 30, content: <p className='body-three'>Body three</p> },
];

const tabs = () => [...container.querySelectorAll('[role="tab"]')];
const key = (el, k) => act(async () => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })));

describe('SectionTabs', () => {
  test('renders a tab list, the first tab selected, wired to its panel', async () => {
    await mount(<SectionTabs items={ITEMS} label='Logs' />);
    const list = container.querySelector('[role="tablist"]');
    expect(list.getAttribute('aria-label')).toBe('Logs');
    expect(tabs().map((t) => t.textContent.replace(/ \(.*\)/, ''))).toEqual(['One', 'Two', 'Three']);
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
    expect(tabs().map((t) => t.tabIndex)).toEqual([0, -1, -1]);
    const panel = container.querySelector('[role="tabpanel"]');
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs()[0].id);
    expect(tabs()[0].getAttribute('aria-controls')).toBe(panel.id);
    expect(container.querySelector('.body-one')).not.toBeNull();
  });

  test('a click selects the tab, writes the param and calls onChange', async () => {
    const onChange = jest.fn();
    window.location.hash = '#tab=logs';
    await mount(<SectionTabs items={ITEMS} onChange={onChange} />);
    await act(async () => tabs()[1].click());
    expect(container.querySelector('.body-two')).not.toBeNull();
    expect(window.location.hash).toContain('section=two');
    expect(window.location.hash).toContain('tab=logs');
    expect(onChange).toHaveBeenCalledWith('two');
  });

  test('arrow keys, Home and End move between tabs', async () => {
    await mount(<SectionTabs items={ITEMS} />);
    await key(tabs()[0], 'ArrowRight');
    expect(tabs()[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs()[1]);
    await key(tabs()[1], 'End');
    expect(tabs()[2].getAttribute('aria-selected')).toBe('true');
    await key(tabs()[2], 'ArrowRight');
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
    await key(tabs()[0], 'ArrowLeft');
    expect(tabs()[2].getAttribute('aria-selected')).toBe('true');
    await key(tabs()[2], 'Home');
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
  });

  test('a deep link picks the tab, an unknown one falls back to the first', async () => {
    window.location.hash = '#tab=logs&section=three';
    await mount(<SectionTabs items={ITEMS} />);
    expect(tabs()[2].getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('.body-three')).not.toBeNull();
    await act(async () => {
      window.location.hash = '#tab=logs&section=nope';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(tabs()[0].getAttribute('aria-selected')).toBe('true');
  });

  test('add-on items appear in order and a controlled value wins', async () => {
    const items = [...ITEMS, { id: 'addon', label: 'Add-on', order: 15, render: () => <p className='body-addon'>x</p> }];
    await mount(<SectionTabs items={items} value='addon' />);
    expect(tabs().map((t) => t.textContent.replace(/ \(.*\)/, ''))).toEqual(['One', 'Add-on', 'Two', 'Three']);
    expect(container.querySelector('.body-addon')).not.toBeNull();
  });

  test('is on the public extension object next to SectionPanel (with FilterBar)', () => {
    const target = {};
    exposeSectionPanel(target);
    expect(typeof target.SectionTabs).toBe('function');
    expect(typeof target.FilterBar).toBe('function');
    expect(typeof target.SectionPanel).toBe('function');
  });
});
