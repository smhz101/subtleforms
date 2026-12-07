/**
 * The webhook test button works without SubtleForms Pro, as soon as an
 * address is typed, and uses the free route (2.4.1). Before, it needed a
 * licensed Pro and an address starting with https://.
 */
import { createRoot, useState } from '@wordpress/element';
import { act } from 'react';
import apiFetch from '@wordpress/api-fetch';
import WebhooksPanel from './WebhooksPanel';
import { withClient } from '../../../../../tests/js/queryWrapper';

jest.mock('@wordpress/api-fetch', () => jest.fn());
jest.mock('./extensions.scss', () => ({}));

global.IS_REACT_ACT_ENVIRONMENT = true;
window.matchMedia =
  window.matchMedia ||
  (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));

function mount(settings = {}, updateSetting = () => {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(withClient(<WebhooksPanel settings={settings} updateSetting={updateSetting} />)));
  return { container, unmount: () => act(() => root.unmount()) };
}

function type(input, value) {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('WebhooksPanel test request', () => {
  beforeEach(() => {
    window.subtleformsAdmin = { hasProPlugin: false };
    apiFetch.mockReset();
  });

  test('is enabled without Pro once an address is typed, and sends it with https://', async () => {
    apiFetch.mockResolvedValue({ data: { ok: true, message: 'Delivered. The endpoint answered HTTP 200 in 5 ms.' } });
    const { container, unmount } = mount();
    const button = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Send test request'));
    const url = container.querySelector('input[type="url"]');

    expect(button.disabled).toBe(true);
    type(url, 'hooks.example.com/abc');
    expect(button.disabled).toBe(false);

    await act(async () => {
      button.click();
    });
    expect(apiFetch).toHaveBeenCalledWith(
      expect.objectContaining({
        path: '/subtleforms/v1/webhooks/test',
        method: 'POST',
        data: expect.objectContaining({ url: 'https://hooks.example.com/abc', method: 'POST' }),
      })
    );
    expect(container.textContent).toContain('Delivered.');
    unmount();
  });

  test('shows the reason when the server refuses the address', async () => {
    apiFetch.mockRejectedValue({ error: { code: 'blocked_url', message: 'WordPress blocks requests to localhost:9.' } });
    const { container, unmount } = mount();
    const button = [...container.querySelectorAll('button')].find((b) => b.textContent.includes('Send test request'));
    type(container.querySelector('input[type="url"]'), 'http://localhost:9/x');
    await act(async () => {
      button.click();
    });
    expect(container.textContent).toContain('WordPress blocks requests to localhost:9.');
    expect(container.textContent).not.toContain('need SubtleForms Pro');
    unmount();
  });
});

describe('WebhooksPanel header', () => {
  test('has the standard header, one description, and no second explanation in the body', () => {
    const { container, unmount } = mount();
    const header = container.querySelector('.sf-section-header');
    expect(header.querySelector('h2').textContent).toBe('Webhooks');
    expect(header.querySelectorAll('p')).toHaveLength(1);
    expect(header.querySelector('.sf-section-header__text svg')).toBeNull();
    expect(container.querySelector('.sf-ext-panel__info')).toBeNull();
    expect(container.querySelector('.sf-ext-panel__body').textContent).toContain('The default body contains the form and entry IDs');
    unmount();
  });
});

describe('WebhooksPanel signing secret', () => {
  const clickButton = (container, label) => act(() => [...container.querySelectorAll('button')].find((b) => b.textContent.trim() === label).click());

  test('a saved secret shows Saved and Replace, never the value', () => {
    const { container, unmount } = mount({ ext_webhooks_signing_secret: '********' });
    expect(container.textContent).toContain('Saved');
    expect(container.textContent).toContain('Replace');
    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(container.innerHTML).not.toContain('********');
    unmount();
  });

  test('a saved secret in the Pro form (mask plus last characters) opens an empty input', () => {
    const { container, unmount } = mount({ ext_webhooks_signing_secret: '********cret' });
    expect(container.textContent).toContain('Saved');
    clickButton(container, 'Replace');
    expect(container.querySelector('input[type="password"]').value).toBe('');
    unmount();
  });

  test('an empty secret shows Not added yet and Add secret key', () => {
    const { container, unmount } = mount({ ext_webhooks_signing_secret: '' });
    expect(container.textContent).toContain('Not added yet');
    expect(container.textContent).toContain('Add secret key');
    unmount();
  });

  test('Generate opens a visible 40 hex secret with a hint, and Cancel gives back the saved state', () => {
    window.crypto = window.crypto || { getRandomValues: (a) => a.fill(171) };
    const Host = () => {
      const [settings, setSettings] = useState({ ext_webhooks_signing_secret: '********' });
      return <WebhooksPanel settings={settings} updateSetting={(k, v) => setSettings((c) => ({ ...c, [k]: v }))} />;
    };
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => root.render(withClient(<Host />)));
    clickButton(container, 'Generate');
    const input = container.querySelector('.sf-secret-field__open input');
    expect(input.type).toBe('text');
    expect(input.value).toMatch(/^[0-9a-f]{40}$/);
    expect(input.getAttribute('autocomplete')).toBe('new-password');
    expect(container.textContent).toContain('Copy this secret now. After you save, it is not shown again.');
    const first = input.value;
    clickButton(container, 'Generate');
    expect(container.querySelector('.sf-secret-field__open input').value).not.toBe(first);
    clickButton(container, 'Cancel');
    expect(container.querySelector('.sf-secret-field__open')).toBeNull();
    expect(container.textContent).toContain('Saved');
    expect(container.textContent).not.toContain('Copy this secret now');
    act(() => root.unmount());
  });
});
