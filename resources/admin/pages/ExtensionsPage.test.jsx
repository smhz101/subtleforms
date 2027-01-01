/**
 * Extensions page: tabs, search, chips, recommendations, cards and actions.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { fireEvent } from '@testing-library/dom';

jest.mock('./ExtensionsPage.scss', () => ({}));
jest.mock('../components/extensions/ExtensionCard.scss', () => ({}));
jest.mock('../components/AdminShell', () => function AdminShellMock({ children, title, isLoading, error }) {
  return (
    <div data-title={title}>
      {isLoading ? <p className='mock-loading'>loading</p> : null}
      {error ? <p className='mock-error'>{error}</p> : null}
      {children}
    </div>
  );
});
jest.mock('../data', () => ({ useExtensions: jest.fn() }));
jest.mock('../data/apiClient', () => ({ apiClient: { post: jest.fn() } }));

import { useExtensions } from '../data';
import { apiClient } from '../data/apiClient';
import ExtensionsPage from './ExtensionsPage';
import ExtensionCard from '../components/extensions/ExtensionCard';
import { recommend } from '../components/extensions/catalog';

global.IS_REACT_ACT_ENVIRONMENT = true;

const plansAction = { label: 'See plans', url: 'https://example.com/plans', kind: 'plans' };
const e = (slug, extra = {}) => ({
  slug,
  title: slug.charAt(0).toUpperCase() + slug.slice(1),
  description: `About ${slug}`,
  category: 'fields',
  plan: 'starter',
  icon: 'edit',
  settingsUrl: '',
  status: 'locked',
  action: plansAction,
  ...extra,
});

const categories = [
  { id: 'payments', label: 'Payments' },
  { id: 'integrations', label: 'Integrations' },
  { id: 'fields', label: 'Fields' },
];

let container;
let root;
let refetch;

async function render(ui) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(ui);
  });
}

async function mount(data, result = {}) {
  refetch = jest.fn().mockResolvedValue({});
  useExtensions.mockReturnValue({ data, isLoading: false, error: null, refetch, ...result });
  await render(<ExtensionsPage />);
}

const click = async (el) => {
  await act(async () => {
    fireEvent.click(el);
  });
};
const byText = (sel, text) => [...container.querySelectorAll(sel)].find((n) => n.textContent.trim() === text);
const titles = () => [...container.querySelectorAll('.sf-ext-card__title')].map((n) => n.textContent);
const search = async (value) => {
  await act(async () => {
    fireEvent.change(container.querySelector('input[type="search"]'), { target: { value } });
  });
};

const catalog = {
  hasAddon: false,
  wooActive: false,
  categories,
  entries: [
    e('mailchimp', { category: 'integrations', plan: 'free', status: 'included', action: { label: 'Settings', url: '/s', kind: 'settings' } }),
    e('signature', { description: 'Sign with a finger' }),
    e('woocommerce', { category: 'payments', plan: 'pro' }),
    e('payments', { category: 'payments' }),
  ],
};

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  apiClient.post.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

test('switches tabs and remembers the last one', async () => {
  await mount(catalog);
  expect(container.querySelector('.sf-ext-section')).not.toBeNull();
  await click(byText('[role=tab]', 'All extensions'));
  expect(container.querySelector('.sf-ext-chips')).not.toBeNull();
  expect(window.localStorage.getItem('subtleforms_extensions_tab')).toBe('all');
  act(() => root.unmount());
  container.remove();
  window.history.replaceState(null, '', '/');
  await mount(catalog);
  expect(container.querySelector('.sf-ext-chips')).not.toBeNull();
});

test('the address opens a tab, before the one used last', async () => {
  window.localStorage.setItem('subtleforms_extensions_tab', 'all');
  window.history.replaceState(null, '', '/#view=plan');
  await mount(catalog);
  expect(container.querySelector('[role=tab][aria-selected=true]').textContent).toBe('My plan');
});

test('filters that match nothing can be cleared', async () => {
  await mount(catalog);
  await click(byText('[role=tab]', 'All extensions'));
  await click(byText('.sf-ext-chip', 'Agency'));
  expect(container.textContent).toContain('No extensions match these filters.');
  await click(byText('button', 'Clear filters'));
  expect(titles()).toHaveLength(4);
});

test('search filters title and description and shows the empty state', async () => {
  await mount(catalog);
  await click(byText('[role=tab]', 'All extensions'));
  await search('FINGER');
  expect(titles()).toEqual(['Signature']);
  await search('zzz');
  expect(container.textContent).toContain('No extensions match "zzz".');
  await click(byText('button', 'Clear search'));
  expect(titles()).toHaveLength(4);
});

test('plan and category chips combine', async () => {
  await mount(catalog);
  await click(byText('[role=tab]', 'All extensions'));
  await click(byText('.sf-ext-chip', 'Starter'));
  expect(titles().sort()).toEqual(['Payments', 'Signature']);
  await click(byText('.sf-ext-chip', 'Payments'));
  expect(titles()).toEqual(['Payments']);
  await click(byText('.sf-ext-chip', 'All'));
  expect(titles()).toHaveLength(4);
});

test('See all jumps to All extensions with the category chip on', async () => {
  await mount(catalog);
  const section = [...container.querySelectorAll('.sf-ext-section')].find((s) => s.textContent.includes('Take payments'));
  await click(section.querySelector('button'));
  expect(byText('.sf-ext-chip', 'Payments').getAttribute('aria-pressed')).toBe('true');
  expect(titles().sort()).toEqual(['Payments', 'Woocommerce']);
});

test('See all puts the tab it opens in the address', async () => {
  await mount(catalog);
  await click(byText('[role=tab]', 'Discover'));
  expect(window.location.hash).toContain('view=discover');
  await click(byText('button', 'See all'));
  expect(window.location.hash).toContain('view=all');
});

test('all extensions sorts active before locked', async () => {
  await mount({ ...catalog, entries: [e('zeta'), e('beta', { status: 'active', action: null })] });
  await click(byText('[role=tab]', 'All extensions'));
  expect(titles()).toEqual(['Beta', 'Zeta']);
});

test('locked cards sort by plan rank, then title', async () => {
  await mount({ ...catalog, entries: [e('b', { plan: 'agency' }), e('z', { plan: 'starter' }), e('a', { plan: 'pro' }), e('c', { plan: 'starter' })] });
  await click(byText('[role=tab]', 'All extensions'));
  expect(titles()).toEqual(['C', 'Z', 'A', 'B']);
});

test('a locked card shows plain text, not a status badge', async () => {
  await render(<ExtensionCard entry={e('a')} />);
  expect(container.querySelector('.sf-status-badge')).toBeNull();
  expect(container.querySelector('.sf-ext-card__state').textContent).toBe('Starter plan');
});

test('recommendations: woo first, then available or update, then next plan', () => {
  const entries = [
    e('payments', { category: 'payments' }),
    e('woocommerce', { category: 'payments', plan: 'pro' }),
    e('own', { status: 'available', plan: 'free' }),
    e('upd', { status: 'update', plan: 'free' }),
    e('pro-thing', { plan: 'pro' }),
  ];
  expect(recommend(entries, true).map((x) => x.slug)).toEqual(['woocommerce', 'upd', 'own']);
  expect(recommend(entries, false).map((x) => x.slug)).toEqual(['upd', 'own', 'payments']);
});

test('recommended row is hidden when nothing qualifies', async () => {
  await mount({ ...catalog, entries: [e('x', { plan: 'agency' })] });
  expect(container.textContent).not.toContain('Recommended for this site');
});

test('My plan without the add-on shows the free state and the included list', async () => {
  await mount(catalog);
  await click(byText('[role=tab]', 'My plan'));
  expect(container.textContent).toContain('You are using the free plugin.');
  expect(container.querySelector('li').textContent).toBe('Mailchimp');
  expect(byText('a', 'See plans').getAttribute('href')).toBe('https://example.com/plans');
});

test('My plan with the add-on groups by status with counts', async () => {
  await mount({
    ...catalog,
    hasAddon: true,
    entries: [e('a', { status: 'active', action: null }), e('b', { status: 'available' }), e('c', { status: 'installed' })],
  });
  await click(byText('[role=tab]', 'My plan'));
  const heads = [...container.querySelectorAll('.sf-ext-section__title')].map((n) => n.textContent);
  expect(heads).toEqual(['Active (1)', 'Ready to install or activate (2)']);
});

describe('card', () => {
  const act1 = (kind) => ({ label: 'Install', url: 'https://example.com', kind });

  test('renders status pill, plan badge and footer text per status', async () => {
    await render(<ExtensionCard entry={e('a', { status: 'update', plan: 'pro', action: act1('update') })} />);
    expect(container.querySelector('.sf-status-badge').textContent).toBe('Update available');
    expect(container.querySelector('.sf-ext-card__plan').textContent).toBe('Pro');
    act(() => root.unmount());
    container.remove();
    await render(<ExtensionCard entry={e('b', { plan: 'agency' })} />);
    expect(container.textContent).toContain('Agency plan');
    act(() => root.unmount());
    container.remove();
    await render(<ExtensionCard entry={e('c', { status: 'included', plan: 'free', action: { label: 'Settings', url: '/s', kind: 'settings' } })} />);
    expect(container.querySelector('.sf-ext-card__footer').textContent).toContain('Included');
    expect(byText('a', 'Settings').getAttribute('href')).toBe('/s');
    expect(byText('a', 'Settings').getAttribute('aria-label')).toBe('Settings: C');
  });

  test.each([
    ['active', 'Active'],
    ['installed', 'Installed, off'],
    ['available', 'Ready to install'],
  ])('says what the site has: %s', async (status, text) => {
    await render(<ExtensionCard entry={e('a', { status, action: null })} />);
    expect(container.querySelector('.sf-status-badge').textContent).toBe(text);
    expect(container.querySelector('.sf-ext-card__footer a, .sf-ext-card__footer button')).toBeNull();
  });

  test.each([
    ['included', true, 'Needs setup'],
    ['active', true, 'Needs setup'],
    ['active', false, 'Active'],
    ['update', true, 'Update available'],
    ['installed', true, 'Installed, off'],
  ])('%s with needsSetup %s says "%s"', async (status, needsSetup, text) => {
    await render(<ExtensionCard entry={e('a', { status, needsSetup, action: null })} />);
    expect(container.querySelector('.sf-status-badge').textContent).toBe(text);
  });

  test('an active extension with settings has a Settings button', async () => {
    await render(<ExtensionCard entry={e('a', { status: 'active', action: null, settingsUrl: '/open' })} />);
    expect(byText('a', 'Settings').getAttribute('href')).toBe('/open');
  });

  test('shows the image when it is https, else the icon', async () => {
    await render(<ExtensionCard entry={e('a', { image: 'https://example.com/a.png' })} />);
    const img = container.querySelector('img.sf-ext-card__image');
    expect(img.getAttribute('src')).toBe('https://example.com/a.png');
    expect(img.getAttribute('alt')).toBe('A');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(container.querySelector('.sf-ext-card__icon')).toBeNull();
    act(() => root.unmount());
    container.remove();
    await render(<ExtensionCard entry={e('b')} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg.sf-ext-card__icon')).not.toBeNull();
  });

  test('ignores an image that is not https', async () => {
    await render(<ExtensionCard entry={e('a', { image: 'http://example.com/a.png' })} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg.sf-ext-card__icon')).not.toBeNull();
  });

  test('plans link opens a new tab with noopener', async () => {
    await render(<ExtensionCard entry={e('a')} />);
    const a = byText('a', 'See plans');
    expect(a.getAttribute('aria-label')).toBe('See plans: A (opens in a new tab)');
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toContain('noopener');
  });

  test('install posts the slug, is busy, then refetches and offers settings', async () => {
    let finish;
    apiClient.post.mockReturnValue(new Promise((r) => { finish = r; }));
    const onChanged = jest.fn();
    await render(<ExtensionCard onChanged={onChanged} entry={e('sig', { status: 'available', settingsUrl: '/open', action: act1('install') })} />);
    await click(byText('button', 'Install'));
    expect(apiClient.post).toHaveBeenCalledWith('/extensions/install', { slug: 'sig' });
    expect(container.querySelector('button').disabled).toBe(true);
    await act(async () => finish({ status: 'installed', settingsUrl: '/open' }));
    expect(onChanged).toHaveBeenCalled();
    expect(container.querySelector('button').disabled).toBe(false);
    expect(byText('a', 'Open settings').getAttribute('href')).toBe('/open');
  });

  test('focus stays at the card when its button goes away', async () => {
    apiClient.post.mockResolvedValue({ status: 'active' });
    const entry = e('sig', { status: 'installed', action: act1('activate') });
    const onChanged = async () => root.render(<ExtensionCard entry={{ ...entry, status: 'active', action: null }} />);
    await render(<ExtensionCard onChanged={onChanged} entry={entry} />);
    container.querySelector('button').focus();
    await click(container.querySelector('button'));
    expect(container.querySelector('button')).toBeNull();
    expect(document.activeElement).toBe(container.querySelector('article'));
  });

  test('focus stays at the card when the new state arrives later', async () => {
    apiClient.post.mockResolvedValue({ status: 'active' });
    const entry = e('sig', { status: 'installed', action: act1('activate') });
    await render(<ExtensionCard entry={entry} />);
    container.querySelector('button').focus();
    await click(container.querySelector('button'));
    await act(async () => root.render(<ExtensionCard entry={{ ...entry, status: 'active', action: null, settingsUrl: '/open' }} />));
    expect(document.activeElement.textContent).toBe('Settings');
  });

  test('an error shows inline and a 409 offers the zip', async () => {
    const err = Object.assign(new Error('File changes are off.'), { status: 409, data: { downloadUrl: 'https://example.com/z.zip' } });
    apiClient.post.mockRejectedValue(err);
    const onChanged = jest.fn();
    await render(<ExtensionCard onChanged={onChanged} entry={e('sig', { status: 'available', action: act1('install') })} />);
    await click(byText('button', 'Install'));
    const alert = container.querySelector('[role=alert]');
    expect(alert.textContent).toContain('File changes are off.');
    expect(byText('a', 'Download the zip').getAttribute('href')).toBe('https://example.com/z.zip');
    expect(onChanged).not.toHaveBeenCalled();
  });

  test('a 409 in the envelope shape (meta) offers the zip too, and other 409s do not', async () => {
    apiClient.post.mockRejectedValue(Object.assign(new Error('Off.'), { status: 409, code: 'file_mods_disabled', meta: { downloadUrl: 'https://example.com/m.zip' } }));
    await render(<ExtensionCard entry={e('sig', { status: 'available', action: act1('install') })} />);
    await click(byText('button', 'Install'));
    expect(byText('a', 'Download the zip').getAttribute('href')).toBe('https://example.com/m.zip');
    apiClient.post.mockRejectedValue(Object.assign(new Error('Needs a newer WordPress.'), { status: 409, code: 'requirements_not_met', data: { status: 409 } }));
    await click(byText('button', 'Install'));
    expect(container.querySelector('[role=alert]').textContent).toBe('Needs a newer WordPress.');
    expect(byText('a', 'Download the zip')).toBeUndefined();
  });

  test('a plain error has no download link', async () => {
    apiClient.post.mockRejectedValue(new Error('No route'));
    await render(<ExtensionCard entry={e('sig', { status: 'installed', action: act1('activate') })} />);
    await click(byText('button', 'Install'));
    expect(container.querySelector('[role=alert]').textContent).toBe('No route');
  });
});

test('shows an error message when the request fails', async () => {
  await mount(undefined, { error: new Error('Request failed') });
  expect(container.querySelector('.mock-error').textContent).toBe('Request failed');
});
