import { act } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import Pager from './Pager';

let host;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
});
afterEach(() => {
  unmountComponentAtNode(host);
  host.remove();
});
const draw = (props) => act(() => render(createElement(Pager, { setPage() {}, ...props }), host));
const buttons = () => [...host.querySelectorAll('button')];

test('is hidden with one page', () => {
  draw({ page: 1, pages: 1 });
  expect(host.querySelector('nav')).toBeNull();
});

test('disables Previous on the first page and Next on the last', () => {
  draw({ page: 1, pages: 3 });
  expect(host.querySelector('nav').getAttribute('aria-label')).toBe('Pagination');
  expect(buttons()[0].disabled).toBe(true);
  expect(buttons()[1].disabled).toBe(false);
  expect(host.textContent).toContain('Page 1 of 3');
  draw({ page: 3, pages: 3 });
  expect(buttons()[0].disabled).toBe(false);
  expect(buttons()[1].disabled).toBe(true);
});
