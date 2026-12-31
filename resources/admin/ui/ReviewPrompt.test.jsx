/**
 * The rating prompt: text, three buttons and Dismiss, each hides the card and
 * calls its handler; the rate link opens the WordPress.org review page.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';

jest.mock('./ReviewPrompt.scss', () => ({}), { virtual: true });
jest.mock('./Icon', () => {
  const stub = () => null;
  const Icon = new Proxy({}, { get: () => stub });
  return { __esModule: true, default: Icon, Icon };
});

import ReviewPrompt, { REVIEW_URL } from './ReviewPrompt';

global.IS_REACT_ACT_ENVIRONMENT = true;

function mount(props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<ReviewPrompt {...props} />));
  return { container, unmount: () => { act(() => root.unmount()); container.remove(); } };
}

const byText = (container, text) =>
  [...container.querySelectorAll('a, button')].find((el) => el.textContent.includes(text));

test('renders the text, three buttons and Dismiss in a labelled section', () => {
  const { container, unmount } = mount();
  const section = container.querySelector('section');
  expect(section.getAttribute('aria-labelledby')).toBe(section.querySelector('h2').id);
  expect(section.textContent).toMatch(/Enjoying Subtle Forms\?/);
  expect(section.textContent).toMatch(/A quick rating on WordPress\.org helps other people find it\./);
  expect(byText(container, 'Rate Subtle Forms')).toBeTruthy();
  expect(byText(container, 'Maybe later')).toBeTruthy();
  expect(byText(container, 'I already did')).toBeTruthy();
  expect(container.querySelector('button[aria-label="Dismiss"]')).not.toBeNull();
  unmount();
});

test('the rate link has the review URL, a new tab and noopener', () => {
  const { container, unmount } = mount();
  const link = byText(container, 'Rate Subtle Forms');
  expect(link.getAttribute('href')).toBe(REVIEW_URL);
  expect(REVIEW_URL).toBe('https://wordpress.org/support/plugin/subtleforms/reviews/#new-post');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  unmount();
});

test.each([
  ['Rate Subtle Forms', 'onRate'],
  ['Maybe later', 'onLater'],
  ['I already did', 'onDone'],
])('%s calls %s and hides the card', (label, handler) => {
  const handlers = { onRate: jest.fn(), onLater: jest.fn(), onDone: jest.fn() };
  const { container, unmount } = mount(handlers);
  const link = byText(container, label);
  link.addEventListener('click', (e) => e.preventDefault());
  act(() => link.click());
  expect(handlers[handler]).toHaveBeenCalledTimes(1);
  Object.keys(handlers).filter((k) => k !== handler).forEach((k) => expect(handlers[k]).not.toHaveBeenCalled());
  expect(container.querySelector('section')).toBeNull();
  unmount();
});

test('Dismiss counts as Maybe later', () => {
  const onLater = jest.fn();
  const { container, unmount } = mount({ onLater });
  act(() => container.querySelector('button[aria-label="Dismiss"]').click());
  expect(onLater).toHaveBeenCalledTimes(1);
  expect(container.querySelector('section')).toBeNull();
  unmount();
});
