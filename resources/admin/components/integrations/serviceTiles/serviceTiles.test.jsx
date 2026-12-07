/**
 * The shared service tile grid and service header: the logo is in colour while
 * the service is on and grey while it is off (and in colour on hover or focus,
 * which the style sheet does), the controls call back, and both are on the
 * public extension object for add-ons.
 */
import fs from 'fs';
import path from 'path';
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { ServiceTileGrid, ServiceDetailHeader, logoClass } from './index';
import { exposeServiceTiles } from './expose';

jest.mock('./serviceTiles.scss', () => ({}));

global.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

const Square = ({ size }) => <svg data-size={size} viewBox='0 0 10 10'><rect width='10' height='10' fill='#f00' /></svg>;

const SERVICES = [
  { slug: 'one', label: 'One', logo: Square, enabled: true },
  { slug: 'two', label: 'Two', logo: Square, enabled: false, statusLabel: 'Not installed' },
  { slug: 'three', label: 'Three', logo: null, brandColor: '#123456', enabled: false },
];

async function mount(node) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root.render(node));
}

afterEach(() => {
  if (root) {
    act(() => root.unmount());
    container.remove();
    root = null;
  }
});

const scss = fs.readFileSync(path.join(__dirname, 'serviceTiles.scss'), 'utf8');

describe('an add-on logo address', () => {
  test('is drawn as an image in the same box', async () => {
    await mount(<ServiceTileGrid services={[{ slug: 'acme', label: 'Acme', logo: 'https://example.com/a.svg', enabled: true }]} onOpen={() => {}} onToggle={() => {}} />);
    const img = container.querySelector('.sf-svc-logo img');
    expect(img.getAttribute('src')).toBe('https://example.com/a.svg');
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('width')).toBe('32');
    expect(img.style.objectFit).toBe('contain');
  });
});

describe('logoClass', () => {
  test('an enabled service is coloured, a disabled one is grey', () => {
    expect(logoClass(true)).toBe('sf-svc-logo--colour');
    expect(logoClass(false)).toBe('sf-svc-logo--grey');
    expect(logoClass(undefined)).toBe('sf-svc-logo--grey');
  });
});

describe('the logo look in the style sheet', () => {
  test('grey is a grayscale filter with a little fade, not a second artwork', () => {
    const grey = scss.slice(scss.indexOf('&--grey {'), scss.indexOf('}', scss.indexOf('&--grey {')));
    expect(grey).toMatch(/filter:\s*grayscale\(1\)/);
    expect(grey).toMatch(/opacity:\s*0\.75/);
  });

  test('hover and keyboard focus on a tile bring the colour back', () => {
    expect(scss).toMatch(/\.sf-svc-tile:hover \.sf-svc-logo--grey,\s*\.sf-svc-tile:focus-within \.sf-svc-logo--grey \{\s*filter:\s*none;\s*opacity:\s*1;/);
  });

  test('the change takes 150ms and none for people who ask for less motion', () => {
    expect(scss).toMatch(/transition:\s*filter 150ms ease, opacity 150ms ease/);
    expect(scss).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.sf-svc-logo \{ transition: none; \}/);
  });
});

describe('ServiceTileGrid layout', () => {
  it('fills the card with columns of at least 250px', () => {
    expect(scss).toContain('repeat(auto-fill, minmax(250px, 1fr))');
  });
});

describe('ServiceTileGrid', () => {
  test('puts the colour class on an enabled logo and the grey class on the others', async () => {
    await mount(<ServiceTileGrid services={SERVICES} onOpen={() => {}} onToggle={() => {}} />);
    const logo = (slug) => container.querySelector(`[data-service="${slug}"] .sf-svc-logo`);
    expect(logo('one').classList.contains('sf-svc-logo--colour')).toBe(true);
    expect(logo('one').classList.contains('sf-svc-logo--grey')).toBe(false);
    expect(logo('two').classList.contains('sf-svc-logo--grey')).toBe(true);
  });

  test('draws the logo component, or the first letter on the brand colour without one', async () => {
    await mount(<ServiceTileGrid services={SERVICES} onOpen={() => {}} onToggle={() => {}} />);
    expect(container.querySelector('[data-service="one"] svg').getAttribute('data-size')).toBe('32');
    const letter = container.querySelector('[data-service="three"] .sf-svc-letter');
    expect(letter.textContent).toBe('T');
    expect(letter.style.background).toBe('rgb(18, 52, 86)');
  });

  test('shows the status words with a dot, and a tag next to the name', async () => {
    await mount(<ServiceTileGrid services={[{ ...SERVICES[1], status: 'warn', tag: 'Pro' }, SERVICES[0]]} onOpen={() => {}} onToggle={() => {}} />);
    expect(container.querySelector('[data-service="two"] .sf-svc-tile__status').textContent).toBe('Not installed');
    expect(container.querySelector('[data-service="two"] .sf-svc-tile__dot--warn')).not.toBeNull();
    expect(container.querySelector('[data-service="two"] .sf-svc-tile__tag').textContent).toBe('Pro');
    expect(container.querySelector('[data-service="one"] .sf-svc-tile__dot--on')).not.toBeNull();
  });

  test('a tile opens its service, and the switch toggles it without opening', async () => {
    const onOpen = jest.fn();
    const onToggle = jest.fn();
    await mount(<ServiceTileGrid services={SERVICES} onOpen={onOpen} onToggle={onToggle} />);
    await act(async () => container.querySelector('[data-service="two"] .sf-svc-tile__open').click());
    expect(onOpen).toHaveBeenCalledWith('two');
    await act(async () => container.querySelector('[data-service="two"] input[type="checkbox"]').click());
    expect(onToggle).toHaveBeenCalledWith('two', true);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test('the switch is named for the service, or by the add-on', async () => {
    await mount(<ServiceTileGrid services={SERVICES.slice(0, 1)} onOpen={() => {}} onToggle={() => {}} toggleLabel={(l) => `Turn on ${l}`} />);
    expect(container.querySelector('label[for="' + container.querySelector('input[type="checkbox"]').id + '"]').textContent).toBe('Turn on One');
  });
});

describe('ServiceDetailHeader', () => {
  test('with backText it is a back link, then a header row with the name, line and switch', async () => {
    const onBack = jest.fn();
    await mount(<ServiceDetailHeader label='One' description='About one.' logo={Square} enabled backText='Email marketing' onBack={onBack} onToggle={() => {}} id='sw' />);
    const back = container.querySelector('a.sf-ext-back');
    expect(back.textContent).toBe('Email marketing');
    await act(async () => back.click());
    expect(onBack).toHaveBeenCalled();
    expect(container.querySelector('h2').textContent).toBe('One');
    expect(container.querySelector('.sf-ext-head__description').textContent).toBe('About one.');
    expect(container.querySelector('.sf-ext-head #sw label').textContent).toBe('Enabled');
  });

  test('has a back button without text, the small logo, the name and the switch', async () => {
    const onBack = jest.fn();
    const onToggle = jest.fn();
    await mount(<ServiceDetailHeader label='One' logo={Square} enabled onBack={onBack} onToggle={onToggle} backLabel='Back to things' id='sw' />);
    const back = container.querySelector('button[aria-label="Back to things"]');
    expect(back.textContent.trim()).toBe('');
    await act(async () => back.click());
    expect(onBack).toHaveBeenCalled();
    expect(container.querySelector('.sf-svc-head__logo .sf-svc-logo').classList.contains('sf-svc-logo--colour')).toBe(true);
    expect(container.querySelector('.sf-svc-head__logo svg').getAttribute('data-size')).toBe('24');
    expect(container.querySelector('h3').textContent).toBe('One');
    expect(container.querySelector('#sw label').textContent).toBe('Enabled');
    await act(async () => container.querySelector('#sw input[type="checkbox"]').click());
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  test('the logo is grey while the service is off', async () => {
    await mount(<ServiceDetailHeader label='One' logo={Square} enabled={false} onBack={() => {}} onToggle={() => {}} />);
    expect(container.querySelector('.sf-svc-head__logo .sf-svc-logo').classList.contains('sf-svc-logo--grey')).toBe(true);
    expect(container.querySelector('label').textContent).toBe('Disabled');
  });
});

describe('the public extension object', () => {
  test('carries both components for add-ons', () => {
    const target = {};
    exposeServiceTiles(target);
    expect(target.ServiceTileGrid).toBe(ServiceTileGrid);
    expect(target.ServiceDetailHeader).toBe(ServiceDetailHeader);
    expect(window.SubtleFormsExtend.ServiceTileGrid).toBe(ServiceTileGrid);
    expect(window.SubtleFormsExtend.ServiceDetailHeader).toBe(ServiceDetailHeader);
  });
});

describe('service info and tile status', () => {
  const { serviceDescription, serviceTag } = require('./serviceInfo');
  const { tileStatus } = require('./tileStatus');
  test('the description is the service own, or the built-in line', () => {
    expect(serviceDescription({ slug: 'brevo' })).toBe('Add new contacts to your Brevo lists.');
    expect(serviceDescription({ slug: 'hubspot' })).toBe('Create and update contacts in HubSpot from your forms.');
    expect(serviceDescription({ slug: 'brevo', description: 'Mine.' })).toBe('Mine.');
    expect(serviceDescription({ slug: 'acme' })).toBe('');
  });
  test('the tag is set by the registration or entry, or is Extension for a service this plugin does not ship', () => {
    expect(serviceTag({ slug: 'a', tag: 'Pro' }, {})).toBe('Pro');
    expect(serviceTag({ slug: 'a' }, { tag: 'Pro' })).toBe('Pro');
    expect(serviceTag({ slug: 'a' }, { builtin: false })).toBe('Extension');
    expect(serviceTag({ slug: 'a' }, { builtin: false, core: true })).toBe('Extension');
    expect(serviceTag({ slug: 'brevo' }, { builtin: true })).toBe('');
  });
  test('a refused key shows Needs attention while the service is on', () => {
    expect(tileStatus(true, false, '', true)).toEqual({ status: 'warn', statusLabel: 'Needs attention' });
    expect(tileStatus(false, false, '', true).statusLabel).toBe('Off');
  });
});

describe('the tile as a whole', () => {
  test('every tile says Active or Off beside the dot when the caller gives no words', async () => {
    await mount(<ServiceTileGrid services={[{ slug: 'a', label: 'A', enabled: true }, { slug: 'b', label: 'B', enabled: false }]} />);
    expect(container.querySelector('[data-service="a"] .sf-svc-tile__status').textContent).toBe('Active');
    expect(container.querySelector('[data-service="b"] .sf-svc-tile__status').textContent).toBe('Off');
  });

  test('the name button is stretched over the tile and the switch sits above it', () => {
    expect(scss).toMatch(/&::after \{\s*content: '';\s*position: absolute;\s*inset: 0;/);
    expect(scss).toMatch(/&__toggle \{\s*position: relative;\s*z-index: 1;/);
    expect(scss).toMatch(/cursor: pointer;/);
    expect(scss).toMatch(/&:has\(\.sf-svc-tile__open:focus-visible\)/);
  });

  test('using the switch neither opens the tile nor lets the click reach it', async () => {
    const onOpen = jest.fn();
    const outer = jest.fn();
    await mount(
      <div onClick={outer}>
        <ServiceTileGrid services={SERVICES.slice(0, 1)} onOpen={onOpen} onToggle={() => {}} />
      </div>
    );
    await act(async () => container.querySelector('input[type="checkbox"]').click());
    expect(onOpen).not.toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
  });
});
