/**
 * The wired rating prompt shows only when the server says so, stores each
 * action and stays hidden when the request fails.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';

jest.mock('../data/apiClient', () => ({
  apiClient: { post: jest.fn(() => Promise.resolve({})) },
}));
jest.mock('../ui/ReviewPrompt.scss', () => ({}), { virtual: true });
jest.mock('../ui/Icon', () => {
  const stub = () => null;
  const Icon = new Proxy({}, { get: () => stub });
  return { __esModule: true, default: Icon, Icon };
});
jest.mock('../ui', () => ({ ReviewPrompt: jest.requireActual('../ui/ReviewPrompt').default }));

import { apiClient } from '../data/apiClient';
import ReviewPromptCard from './ReviewPromptCard';

global.IS_REACT_ACT_ENVIRONMENT = true;

function mount(props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<ReviewPromptCard {...props} />));
  return { container, unmount: () => { act(() => root.unmount()); container.remove(); } };
}

afterEach(() => {
  apiClient.post.mockClear();
  delete window.subtleformsAdmin;
});

test('renders nothing when not eligible', () => {
  const { container, unmount } = mount();
  expect(container.querySelector('section')).toBeNull();
  unmount();
});

test('renders when the page data says so', () => {
  window.subtleformsAdmin = { reviewPrompt: true };
  const { container, unmount } = mount();
  expect(container.querySelector('.sf-review-prompt')).not.toBeNull();
  unmount();
});

test('Maybe later posts the later action and hides, even if the request fails', async () => {
  apiClient.post.mockImplementationOnce(() => Promise.reject(new Error('x')));
  const { container, unmount } = mount({ show: true });
  const later = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Maybe later');
  await act(async () => later.click());
  expect(apiClient.post).toHaveBeenCalledWith('/review-prompt', { action: 'later' });
  expect(container.querySelector('section')).toBeNull();
  unmount();
});

test('I already did posts done', () => {
  const { container, unmount } = mount({ show: true });
  const done = [...container.querySelectorAll('button')].find((b) => b.textContent === 'I already did');
  act(() => done.click());
  expect(apiClient.post).toHaveBeenCalledWith('/review-prompt', { action: 'done' });
  unmount();
});

test('the Forms list renders the prompt as one line under its table', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, 'FormsList.jsx'), 'utf8');
  expect(src.indexOf('<ReviewPromptCard slim />')).toBeGreaterThan(src.indexOf('<ListTable'));
});

test('slim keeps every action', () => {
  const { container, unmount } = mount({ show: true, slim: true });
  expect(container.querySelector('.sf-review-prompt--slim')).not.toBeNull();
  const names = [...container.querySelectorAll('button, a')].map((el) => el.getAttribute('aria-label') || el.textContent);
  expect(names).toEqual(expect.arrayContaining(['Dismiss', 'Maybe later', 'I already did']));
  expect(names.some((name) => name.startsWith('Rate Subtle Forms'))).toBe(true);
  unmount();
});
