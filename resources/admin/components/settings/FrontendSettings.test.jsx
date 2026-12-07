import { act } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import FrontendSettings from './FrontendSettings';

let host;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
});
afterEach(() => {
  unmountComponentAtNode(host);
  host.remove();
});
const draw = (enabled) =>
  act(() =>
    render(
      createElement(FrontendSettings, {
        settings: { submission_limit_enabled: enabled, submission_limit: 5, success_message: '', error_message: '', redirect_after_submit: '' },
        updateSetting() {},
      }),
      host
    )
  );

describe('FrontendSettings', () => {
  test('Maximum Submissions shows only when the limit is on', () => {
    draw(false);
    expect(host.textContent).not.toContain('Maximum Submissions');
    draw(true);
    expect(host.textContent).toContain('Maximum Submissions');
    expect(host.querySelector('input[type="number"]').value).toBe('5');
  });

  test('groups the fields into three cards', () => {
    draw(true);
    expect([...host.querySelectorAll('.sf-card__title')].map((n) => n.textContent)).toEqual(['Messages', 'After submit', 'Submission limit']);
  });
});
