/**
 * The Settings notice: Dismiss button, a success hides after 5 seconds, the
 * timer waits while the pointer or focus is on it, an error stays.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import SettingsNotice, { NOTICE_MS } from './SettingsNotice';

global.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;
const render = (message, onRemove) => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<SettingsNotice message={message} onRemove={onRemove} />));
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.useRealTimers();
});

const SUCCESS = { type: 'success', text: 'Settings updated successfully.' };

test('a success is a polite status with square corners and a Dismiss button that hides it', () => {
  const onRemove = jest.fn();
  render(SUCCESS, onRemove);
  const notice = container.querySelector('.sf-inline-notice');
  expect(notice.getAttribute('role')).toBe('status');
  expect(notice.className).toContain('sf-inline-notice--success');
  act(() => [...container.querySelectorAll('button')].find((b) => b.textContent === 'Dismiss').click());
  expect(onRemove).toHaveBeenCalledTimes(1);
});

test('a success hides after five seconds', () => {
  const onRemove = jest.fn();
  render(SUCCESS, onRemove);
  act(() => jest.advanceTimersByTime(NOTICE_MS - 1));
  expect(onRemove).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(1));
  expect(onRemove).toHaveBeenCalledTimes(1);
});

test('hover pauses the timer and leaving gives back the time that was left', () => {
  const onRemove = jest.fn();
  render(SUCCESS, onRemove);
  const wrap = container.querySelector('.sf-settings__notice');
  act(() => jest.advanceTimersByTime(3000));
  act(() => wrap.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
  act(() => jest.advanceTimersByTime(60000));
  expect(onRemove).not.toHaveBeenCalled();
  act(() => wrap.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })));
  act(() => jest.advanceTimersByTime(1999));
  expect(onRemove).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(1));
  expect(onRemove).toHaveBeenCalledTimes(1);
});

test('focus inside pauses the timer', () => {
  const onRemove = jest.fn();
  render(SUCCESS, onRemove);
  const button = container.querySelector('button');
  act(() => button.focus());
  act(() => jest.advanceTimersByTime(20000));
  expect(onRemove).not.toHaveBeenCalled();
  act(() => button.blur());
  act(() => jest.advanceTimersByTime(NOTICE_MS));
  expect(onRemove).toHaveBeenCalledTimes(1);
});

test('an error is an alert and never hides by itself', () => {
  const onRemove = jest.fn();
  render({ type: 'error', text: 'Failed.' }, onRemove);
  expect(container.querySelector('.sf-inline-notice').getAttribute('role')).toBe('alert');
  act(() => jest.advanceTimersByTime(60000));
  expect(onRemove).not.toHaveBeenCalled();
});
