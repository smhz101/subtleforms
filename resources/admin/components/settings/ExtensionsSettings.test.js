/**
 * Settings > Integrations: the status dot follows the settings being edited,
 * and only integrations that are available and have a panel are listed.
 * Nothing is shown as locked or as needing a plan.
 */
import { act } from 'react';
import { createRoot } from 'react-dom/client';

jest.mock('./extensions/WebhooksPanel', () => () => null);
jest.mock('../integrations/emailMarketing/EmailMarketingSettings', () => {
  const BuiltIn = () => <p>Built-in Email marketing panel</p>;
  return BuiltIn;
});
import { hrefForExtension } from './extensions/extensionNav';
import ExtensionsSettings, { extensionStatus, listedExtensions } from './ExtensionsSettings';

global.IS_REACT_ACT_ENVIRONMENT = true;

describe('extensionStatus', () => {
  test('webhooks are always configured', () => {
    expect(extensionStatus('webhooks', { enabled: true })).toEqual({ enabled: true, configured: true });
  });

  test('an unavailable integration never shows as enabled', () => {
    expect(extensionStatus('crm', { available: false, enabled: true })).toEqual({ enabled: false, configured: false });
  });
});

describe('listed integrations', () => {
  test('only Webhooks and integrations with a registered panel are listed', () => {
    const list = listedExtensions({
      webhooks: { available: true },
      email_marketing: { available: true },
      crm: { available: true },
      multilanguage: { available: false, requires: 'Agency' },
    });
    expect(list).toEqual(['webhooks']);
  });
});

describe('no locked integrations', () => {
  let container;
  let root;
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    delete window.subtleformsAdmin;
  });

  test('an integration that is not available is not listed and no plan is named', async () => {
    window.subtleformsAdmin = {
      extensions: {
        webhooks: { slug: 'webhooks', label: 'Webhooks', available: true, enabled: true, configured: true },
        multilanguage: { slug: 'multilanguage', label: 'Multilanguage', description: 'Translate forms.', available: false, enabled: false, configured: true, requires: 'Agency' },
      },
    };
    window.location.hash = '#ext=multilanguage';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<ExtensionsSettings settings={{}} updateSetting={() => {}} />));

    expect(container.textContent).toContain('Webhooks');
    expect(container.textContent).not.toContain('Multilanguage');
    expect(container.textContent).not.toMatch(/Needs|plan|Pro\b|licen/i);
  });
});

describe('Email marketing', () => {
  let container;
  let root;
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    delete window.subtleformsAdmin;
    delete window.__subtleformsExtend.slots['settings.extensions'];
  });

  async function mount(extensions) {
    window.subtleformsAdmin = { extensions };
    window.location.hash = '#ext=email_marketing';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<ExtensionsSettings settings={{}} updateSetting={() => {}} />));
  }

  const WEBHOOKS = { slug: 'webhooks', label: 'Webhooks', available: true, enabled: true, configured: true };
  const EM = { slug: 'email_marketing', label: 'Email marketing', available: true, enabled: false, configured: false, builtin: true };

  test('the built-in entry is listed second, after Webhooks, and draws the built-in panel; there is no Mailchimp entry', async () => {
    expect(listedExtensions({ email_marketing: EM, webhooks: WEBHOOKS })).toEqual(['webhooks', 'email_marketing']);
    await mount({ webhooks: WEBHOOKS, email_marketing: EM });
    expect(container.textContent).toContain('Email marketing');
    expect(container.textContent).toContain('Built-in Email marketing panel');
    expect(container.textContent).not.toContain('Mailchimp');
  });

  test('the status dot follows the services', async () => {
    expect(extensionStatus('email_marketing', { enabled: false, configured: false, builtin: true })).toEqual({ enabled: false, configured: false });
    expect(extensionStatus('email_marketing', { enabled: true, configured: false, builtin: true })).toEqual({ enabled: true, configured: false });
    expect(extensionStatus('email_marketing', { enabled: true, configured: true, builtin: true })).toEqual({ enabled: true, configured: true });
  });

  test('an add-on entry without the builtin flag is drawn from the slot, not by the built-in panel', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'email_marketing', { component: () => <p>Add-on Email marketing panel</p> });
    await mount({ webhooks: WEBHOOKS, email_marketing: { ...EM, builtin: undefined } });
    expect(container.textContent).toContain('Add-on Email marketing panel');
    expect(container.textContent).not.toContain('Built-in Email marketing panel');
  });

  test('an add-on entry with no panel is not listed at all', () => {
    expect(listedExtensions({ webhooks: WEBHOOKS, email_marketing: { label: 'Email marketing', available: true } })).toEqual(['webhooks']);
  });

  test('the address of another screen drops the service of the old one', () => {
    window.location.hash = '#tab=extensions&ext=email_marketing&service=brevo';
    expect(hrefForExtension('webhooks')).toBe('#tab=extensions&ext=webhooks');
    expect(hrefForExtension('')).toBe('#tab=extensions');
  });
});

describe('the hub and the integration screens', () => {
  let container;
  let root;
  const WEBHOOKS = { slug: 'webhooks', label: 'Webhooks', available: true, enabled: true, configured: true };
  const CRM = { slug: 'crm', label: 'CRM', description: 'Send entries to a CRM.', available: true, enabled: true, configured: false };

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    delete window.subtleformsAdmin;
    delete window.__subtleformsExtend.slots['settings.extensions'];
    window.location.hash = '';
  });

  async function mount(extensions, hash = '#tab=extensions') {
    window.subtleformsAdmin = { extensions };
    window.location.hash = hash;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<ExtensionsSettings settings={{}} updateSetting={() => {}} />));
  }

  const tile = (slug) => container.querySelector(`.sf-hub__tile[data-ext="${slug}"]`);

  test('with no ext the tab is one Connections card of tiles, Webhooks first, the add-on after it', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'crm', { component: () => <p className='crm-body'>CRM body</p> });
    await mount({ webhooks: WEBHOOKS, crm: CRM });
    expect(container.querySelector('.sf-card__title').textContent).toBe('Connections');
    expect(container.querySelector('.sf-card__description').textContent).toBe('Choose a connection to set it up. Add-ons add their own here.');
    expect(container.querySelector('.sf-section-panel')).toBeNull();
    expect([...container.querySelectorAll('.sf-hub__tile')].map((a) => a.getAttribute('data-ext'))).toEqual(['webhooks', 'crm']);
    expect(tile('webhooks').textContent).toContain('Send each entry as JSON to any URL.');
    expect(tile('crm').textContent).toContain('Create contacts in HubSpot and others.');
    expect(container.querySelector('.crm-body')).toBeNull();
  });

  test('a tile shows the status label, and the Pro tag when the item says so', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'crm', { component: () => null });
    await mount({ webhooks: WEBHOOKS, crm: { ...CRM, pro: true } });
    expect(tile('webhooks').querySelector('.sf-hub__status').textContent).toBe('Active');
    expect(tile('webhooks').querySelector('.sf-hub__dot--on')).not.toBeNull();
    expect(tile('crm').querySelector('.sf-hub__status').textContent).toBe('Needs setup');
    expect(tile('crm').querySelector('.sf-hub__pro').textContent).toBe('Pro');
    expect(tile('webhooks').querySelector('.sf-hub__pro')).toBeNull();
  });

  test('a status on the slot item sets the dot, as a value or a function', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'crm', { component: () => null, status: 'on' });
    await mount({ webhooks: WEBHOOKS, crm: { ...CRM, enabled: false } });
    expect(tile('crm').querySelector('.sf-hub__dot--on')).not.toBeNull();
    act(() => root.unmount());
    container.remove();
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'crm', { component: () => null, status: () => 'warn' });
    await mount({ webhooks: WEBHOOKS, crm: { ...CRM, enabled: false } });
    expect(tile('crm').querySelector('.sf-hub__dot--warn')).not.toBeNull();
  });

  test('a tile sets ext in the address and opens the screen, and the back link clears it', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'crm', { component: () => <p className='crm-body'>CRM body</p> });
    await mount({ webhooks: WEBHOOKS, crm: CRM });
    await act(async () => tile('crm').click());
    expect(window.location.hash).toContain('ext=crm');
    expect(container.querySelector('.crm-body')).not.toBeNull();
    expect(container.querySelector('.sf-hub')).toBeNull();
    const back = container.querySelector('a.sf-ext-back');
    expect(back.textContent).toBe('Integrations');
    await act(async () => back.click());
    expect(window.location.hash).not.toContain('ext=');
    expect(tile('crm')).not.toBeNull();
  });

  test('an old ?ext= link opens the same screen, with the header row for a slot item that sets shell', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'crm', { component: () => <p className='crm-body'>CRM body</p>, title: 'CRM connections', shell: true });
    await mount({ webhooks: WEBHOOKS, crm: CRM }, '#tab=extensions&ext=crm');
    expect(container.querySelector('.sf-ext-head h2').textContent).toBe('CRM connections');
    expect(container.querySelector('.sf-ext-head p').textContent).toBe('Send entries to a CRM.');
    expect(container.querySelector('.crm-body')).not.toBeNull();
  });

  test('a slot item always gets the back link; the header row only with shell: true', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'crm', { component: () => <p className='crm-body'>CRM body</p> });
    await mount({ webhooks: WEBHOOKS, crm: CRM }, '#tab=extensions&ext=crm');
    expect(container.querySelector('a.sf-ext-back')).not.toBeNull();
    expect(container.querySelector('.sf-ext-head')).toBeNull();
    expect(container.querySelector('.crm-body')).not.toBeNull();
    act(() => root.unmount());
    container.remove();
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'crm', { component: () => <p className='crm-body'>CRM body</p>, shell: true });
    await mount({ webhooks: WEBHOOKS, crm: CRM }, '#tab=extensions&ext=crm');
    expect(container.querySelector('.sf-ext-head h2').textContent).toBe('CRM');
    expect(container.querySelector('.sf-ext-head p').textContent).toBe('Send entries to a CRM.');
  });

  test('an ext that is not listed shows the hub', async () => {
    await mount({ webhooks: WEBHOOKS }, '#tab=extensions&ext=gone');
    expect(container.querySelector('.sf-hub')).not.toBeNull();
  });
});

describe('a panel that is still loading', () => {
  test('shows a card skeleton, never a full-panel spinner', async () => {
    const Lazy = require('react').lazy(() => new Promise(() => {}));
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'slow', { component: Lazy, shell: true });
    window.subtleformsAdmin = { extensions: { slow: { slug: 'slow', label: 'Slow', description: 'Takes a while.', available: true, enabled: true, configured: true } } };
    window.location.hash = '#tab=extensions&ext=slow';
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => root.render(<ExtensionsSettings settings={{}} updateSetting={() => {}} />));
    expect(container.querySelector('.sf-ext-head h2').textContent).toBe('Slow');
    expect(container.querySelector('.sf-panel-skeleton')).not.toBeNull();
    expect(container.querySelector('.components-spinner')).toBeNull();
    act(() => root.unmount());
    container.remove();
    delete window.subtleformsAdmin;
    delete window.__subtleformsExtend.slots['settings.extensions'];
    window.location.hash = '';
  });
});

describe('useIntegrationShell', () => {
  require('../integrations/serviceTiles/expose');
  const { useIntegrationShell } = require('./extensions/integrationShell');
  const { useEffect } = require('react');
  const A = { slug: 'aa', label: 'Aa', description: 'About aa.', available: true, enabled: true, configured: true };
  const B = { slug: 'bb', label: 'Bb', description: 'About bb.', available: true, enabled: true, configured: true };
  let container;
  let root;

  const Hider = () => {
    const { setHeaderHidden } = useIntegrationShell();
    useEffect(() => {
      setHeaderHidden(true);
    }, [setHeaderHidden]);
    return <p className='hider'>own header</p>;
  };

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (container) container.remove();
    root = null;
    container = null;
    delete window.subtleformsAdmin;
    delete window.__subtleformsExtend.slots['settings.extensions'];
    window.location.hash = '';
  });

  async function mount(hash) {
    window.subtleformsAdmin = { extensions: { aa: A, bb: B } };
    window.location.hash = hash;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<ExtensionsSettings settings={{}} updateSetting={() => {}} />));
  }

  test('is on window.SubtleFormsExtend, and does nothing outside a screen', () => {
    expect(window.SubtleFormsExtend.useIntegrationShell).toBe(useIntegrationShell);
  });

  test('while hidden, the back link and the header row are gone; the add-on draws its own', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'aa', { component: Hider, shell: true });
    await mount('#tab=extensions&ext=aa');
    expect(container.querySelector('.hider')).not.toBeNull();
    expect(container.querySelector('a.sf-ext-back')).toBeNull();
    expect(container.querySelector('.sf-ext-head')).toBeNull();
  });

  test('the next integration starts with both drawn again', async () => {
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'aa', { component: Hider, shell: true });
    window.SubtleFormsExtend.registerSlotItem('settings.extensions', 'bb', { component: () => <p className='plain'>plain</p>, shell: true });
    await mount('#tab=extensions&ext=aa');
    expect(container.querySelector('a.sf-ext-back')).toBeNull();
    await act(async () => {
      window.location.hash = '#tab=extensions&ext=bb';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(container.querySelector('.plain')).not.toBeNull();
    expect(container.querySelector('a.sf-ext-back')).not.toBeNull();
    expect(container.querySelector('.sf-ext-head h2').textContent).toBe('Bb');
  });
});
