/**
 * Settings > Integrations > CRM: the grid with one tile, the HubSpot screen,
 * the form panel and the note about Pro. The API is mocked.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import CrmSettings from './CrmSettings';
import CrmFormPanel from './CrmFormPanel';
import { setPropertyRow } from './HubSpotFormPanel';
import { crmApi } from './api';
import { registerCrmService, registerSlotItem } from '../../../../shared/extend';
import { withClient } from '../../../../../tests/js/queryWrapper';

jest.mock('../emailMarketing/emailMarketing.scss', () => ({}));
jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  crmApi: {
    all: jest.fn(),
    state: jest.fn(),
    setEnabled: jest.fn(),
    connect: jest.fn(),
    test: jest.fn(),
    disconnect: jest.fn(),
    properties: jest.fn(),
    dismissBanner: jest.fn(),
  },
}));

global.IS_REACT_ACT_ENVIRONMENT = true;

const CONNECTED = { enabled: true, status: 'connected', has_key: true, connected: true, last4: 'ab12', account_name: 'Acme Portal (123456)', error: '' };

let container;
let root;

function pageData(overrides = {}) {
  return {
    extensions: { crm: { slug: 'crm', builtin: true, enabled: false, configured: false } },
    crm: {
      services: { hubspot: { slug: 'hubspot', label: 'HubSpot', available: true, enabled: false, configured: false, builtin: true } },
      extras: [],
      banner: { show: true, url: 'https://subtleforms.com/pro/' },
    },
    ...overrides,
  };
}

async function mount(element, data = pageData(), hash = '#tab=extensions&ext=crm', all = { services: { hubspot: CONNECTED } }, state = CONNECTED) {
  window.subtleformsAdmin = data;
  window.history.replaceState(null, '', `/wp-admin/admin.php${hash}`);
  crmApi.state.mockResolvedValue(state);
  crmApi.all.mockResolvedValue(all);
  crmApi.setEnabled.mockResolvedValue(CONNECTED);
  crmApi.properties.mockResolvedValue([
    { name: 'email', label: 'Email' },
    { name: 'jobtitle', label: 'Job title' },
  ]);
  crmApi.dismissBanner.mockResolvedValue({ dismissed: true });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(withClient(element)));
}

const tile = (slug) => container.querySelector(`.sf-svc-tile[data-service="${slug}"]`);

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
  delete window.subtleformsAdmin;
  ['crm.service.settings', 'crm.service.form'].forEach((slot) => delete window.__subtleformsExtend.slots[slot]);
  window.history.replaceState(null, '', '/');
});

describe('the grid', () => {
  test('has one tile, HubSpot, with its own switch and no Save button', async () => {
    await mount(<CrmSettings />);
    const tiles = [...container.querySelectorAll('.sf-svc-tile')];
    expect(tiles.map((t) => t.getAttribute('data-service'))).toEqual(['hubspot']);
    expect(tile('hubspot').querySelector('input[type="checkbox"]')).not.toBeNull();
    expect(container.textContent).toContain('Send contacts to HubSpot from the forms you choose.');
    expect([...container.querySelectorAll('button')].some((b) => /save changes/i.test(b.textContent))).toBe(false);
  });

  test('shows the note about Pro, and hides it once an add-on registers extras', async () => {
    await mount(<CrmSettings />);
    expect(container.querySelector('.sf-em-pro')).not.toBeNull();
    act(() => root.unmount());
    container.remove();
    registerSlotItem('crm.service.settings', 'pro-extras', { component: () => null });
    await mount(<CrmSettings />);
    expect(container.querySelector('.sf-em-pro')).toBeNull();
  });

  test('a service the server does not list gets no tile', async () => {
    registerCrmService('acme', { label: 'Acme', settingsComponent: () => null });
    await mount(<CrmSettings />);
    expect(tile('acme')).toBeNull();
    delete window.__subtleformsExtend.crm.acme;
  });
  test("an add-on's service opens from the page data and never asks this plugin's route for its state", async () => {
    registerCrmService('acme', { label: 'Acme', settingsComponent: ({ connection }) => <p id='acme-screen'>{connection.label}</p> });
    const data = pageData();
    data.crm.services.acme = { slug: 'acme', label: 'Acme Pro', available: true, enabled: false, configured: false, builtin: false };
    await mount(<CrmSettings />, data, '#tab=extensions&ext=crm&service=acme', { services: {} });
    await act(async () => {});
    expect(crmApi.state).not.toHaveBeenCalledWith('acme');
    expect(container.querySelector('#acme-screen')?.textContent).toBe('Acme Pro');
    delete window.__subtleformsExtend.crm.acme;
  });
});

describe('the HubSpot screen', () => {
  test('opens from the address and shows the portal name and a masked token', async () => {
    await mount(<CrmSettings />, pageData(), '#tab=extensions&ext=crm&service=hubspot');
    expect(container.querySelector('.sf-crm-detail')).not.toBeNull();
    expect(container.textContent).toContain('Acme Portal (123456)');
    expect(container.textContent).toContain('ab12');
    expect(container.textContent).not.toMatch(/pat-/);
  });

  test('test connection shows the portal name and id from the server', async () => {
    crmApi.test = crmApi.test.mockResolvedValue({ ok: true, message: 'Connected to Acme Portal (123456).', state: CONNECTED });
    await mount(<CrmSettings />, pageData(), '#tab=extensions&ext=crm&service=hubspot');
    crmApi.test.mockResolvedValue({ ok: true, message: 'Connected to Acme Portal (123456).', state: CONNECTED });
    const btn = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Test connection');
    await act(async () => btn.click());
    expect(container.querySelector('[role="status"]').textContent).toContain('Acme Portal (123456)');
  });
});

describe('the HubSpot service key screen', () => {
  const NONE = { enabled: true, status: 'none', has_key: false, connected: false, last4: '', account_name: '', error: '' };

  test('asks for a HubSpot service key and shows numbered steps with the real HubSpot pages', async () => {
    await mount(<CrmSettings />, pageData(), '#tab=extensions&ext=crm&service=hubspot', { services: { hubspot: NONE } }, NONE);
    expect(container.textContent).toContain('HubSpot service key');
    expect(container.querySelector('input[type="password"]').getAttribute('placeholder')).toBe('pat-na1-...');
    expect(container.textContent).toContain('Development > Keys > Service keys');
    expect(container.textContent).toContain('A legacy private app access token also works.');
    expect(container.querySelector('ol.sf-steps__list')).not.toBeNull();
    const hrefs = [...container.querySelectorAll('a.sf-steps__link')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('https://app.hubspot.com/');
    expect(hrefs).toContain('https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/account-service-keys');
    ['crm.objects.contacts.read', 'crm.objects.contacts.write', 'crm.schemas.contacts.read'].forEach((scope) => expect(container.textContent).toContain(scope));
    expect(container.textContent).not.toMatch(/Access token|private app access token to connect/);
  });

  test('a rejected key shows the clear sentence on the card', async () => {
    const REJECTED = { ...CONNECTED, status: 'error', connected: false, error: 'HubSpot rejected the key. If you rotated it, paste the new key.' };
    await mount(<CrmSettings />, pageData(), '#tab=extensions&ext=crm&service=hubspot', { services: { hubspot: REJECTED } }, REJECTED);
    await act(async () => {});
    expect(container.querySelector('.sf-em-card__summary').textContent).toContain('HubSpot rejected the key. If you rotated it, paste the new key.');
    expect(container.textContent).toContain('Needs attention');
  });
});

describe('the form panel', () => {
  const schema = {
    fields: [
      { key: 'email', type: 'email', label: 'Email' },
      { key: 'name', type: 'text', label: 'Name' },
    ],
  };

  test('lists HubSpot only while it is switched on in Settings', async () => {
    await mount(<CrmFormPanel schema={schema} integrations={{}} patch={jest.fn()} fieldOptions={[]} />, pageData(), '', { services: { hubspot: { ...CONNECTED, enabled: false } } });
    await act(async () => {});
    expect(container.querySelector('[data-service="hubspot"]')).toBeNull();
    expect(container.textContent).toContain('No CRM is switched on.');
  });

  test('the switch patches the form and the mapping shows email as required', async () => {
    const patch = jest.fn();
    window.subtleformsAdmin = null;
    await mount(<CrmFormPanel schema={schema} integrations={{ hubspot: { enabled: true } }} patch={patch} fieldOptions={[{ label: 'Name', value: 'name' }]} />, pageData({
      crm: { services: { hubspot: { enabled: true, configured: true } }, extras: [], banner: { show: false, url: '' } },
    }));
    await act(async () => {});
    const section = container.querySelector('[data-service="hubspot"]');
    expect(section).not.toBeNull();
    expect(section.textContent).toContain('required');
    expect(section.textContent).toContain('Job title');
    expect(section.textContent).toContain('Update existing contacts');
  });

  test('renders what an add-on draws in the crm.service.form slot', async () => {
    registerSlotItem('crm.service.form', 'extra', { component: ({ service }) => <p id='extra'>{service}</p> });
    await mount(<CrmFormPanel schema={schema} integrations={{ hubspot: { enabled: true } }} patch={jest.fn()} fieldOptions={[]} />, pageData({
      crm: { services: { hubspot: { enabled: true, configured: true } }, extras: [], banner: { show: false, url: '' } },
    }));
    await act(async () => {});
    expect(container.querySelector('#extra')?.textContent).toBe('hubspot');
  });
});

describe('setPropertyRow', () => {
  test('adds, changes and removes a row, keeping the others', () => {
    let rows = setPropertyRow([], 'jobtitle', 'role');
    expect(rows).toEqual([{ field: 'role', property: 'jobtitle' }]);
    rows = setPropertyRow(rows, 'city', 'town');
    rows = setPropertyRow(rows, 'jobtitle', 'position');
    expect(rows).toEqual([
      { field: 'position', property: 'jobtitle' },
      { field: 'town', property: 'city' },
    ]);
    expect(setPropertyRow(rows, 'jobtitle', '')).toEqual([{ field: 'town', property: 'city' }]);
  });
});

describe('the CRM screens in the new layout', () => {
  const scss = require('fs').readFileSync(require('path').join(__dirname, '../screen/screen.scss'), 'utf8');

  test('the grid has a back link to Integrations, a Services card and the Pro card, all full width', async () => {
    await mount(<CrmSettings />);
    expect(container.querySelector('a.sf-ext-back').textContent).toBe('Integrations');
    expect(container.querySelector('.sf-card__title').textContent).toBe('Services');
    expect(container.querySelector('.sf-card .sf-svc-grid')).not.toBeNull();
    expect(container.querySelector('.sf-em-pro')).not.toBeNull();
    // No extra right-hand space: the stack and its cards set no margin or padding on the right.
    const stack = scss.slice(scss.indexOf('.sf-ext-stack {'), scss.indexOf('}', scss.indexOf('.sf-ext-stack {')));
    expect(stack).not.toMatch(/margin|padding|max-width/);
    // Pro's style sheet gives a `.sf-crm` element a 760px maximum width; this screen must not carry that class.
    expect(container.querySelector('.sf-crm-screen')).not.toBeNull();
    expect(container.querySelector('.sf-crm')).toBeNull();
  });

  test('the HubSpot screen has "<- CRM", the header row, Connection and the guide as cards; the back link returns to the grid', async () => {
    await mount(<CrmSettings />, pageData(), '#tab=extensions&ext=crm&service=hubspot', undefined, { ...CONNECTED, has_key: false, status: 'none' });
    expect(container.querySelector('a.sf-ext-back').textContent).toBe('CRM');
    expect(container.querySelector('.sf-ext-head h2').textContent).toBe('HubSpot');
    const titles = [...container.querySelectorAll('.sf-card__title, .sf-guide__title')].map((el) => el.textContent);
    expect(titles).toContain('Connection');
    expect(titles).toContain('How to connect HubSpot');
    expect(container.querySelector('.sf-guide').classList.contains('is-open')).toBe(true);
    await act(async () => container.querySelector('a.sf-ext-back').click());
    expect(container.querySelector('.sf-svc-grid')).not.toBeNull();
    expect(window.location.hash).not.toContain('service=');
  });
});
