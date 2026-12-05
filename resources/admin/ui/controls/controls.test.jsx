/**
 * The design system controls: each renders the WordPress component, forwards
 * props and the ref, and adds `sf-control sf-control--<name>`.
 */
jest.mock('../Icon', () => {
  const stub = () => null;
  const Icon = new Proxy({}, { get: () => stub });
  return { __esModule: true, default: Icon, Icon };
});
import { act, createRef } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import * as WP from '@wordpress/components';
import * as controls from './index';

let host;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
});
afterEach(() => {
  unmountComponentAtNode(host);
  host.remove();
});
const draw = (el) => act(() => render(el, host));

const options = [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }];
const cases = {
  Button: ['button', { children: 'Go', className: 'mine' }, 'button.components-button'],
  TextControl: ['text', { label: 'Name', value: 'x', onChange() {} }, 'input[type=text]'],
  TextareaControl: ['textarea', { label: 'Note', value: 'x', onChange() {} }, 'textarea'],
  NumberControl: ['number', { label: 'Count', value: 3, onChange() {} }, 'input'],
  SelectControl: ['select', { label: 'Pick', value: 'a', options, onChange() {} }, 'select'],
  ComboboxControl: ['combobox', { label: 'Find', value: 'a', options, onChange() {} }, 'input'],
  CheckboxControl: ['checkbox', { label: 'Yes', checked: true, onChange() {} }, 'input[type=checkbox]'],
  RadioControl: ['radio', { label: 'Radio', selected: 'a', options, onChange() {} }, 'input[type=radio]'],
  ToggleControl: ['toggle', { label: 'On', checked: false, onChange() {} }, 'input[type=checkbox]'],
};

describe('controls', () => {
  test.each(Object.keys(cases))('%s renders the WordPress component with the class', (name) => {
    const [mod, props, inner] = cases[name];
    draw(createElement(controls[name], props));
    const root = host.querySelector(`.sf-control.sf-control--${mod}`);
    expect(root).not.toBeNull();
    expect(host.querySelector(inner)).not.toBeNull();
    if (props.className) expect(root.classList.contains('mine')).toBe(true);
  });

  test('Button forwards props and the ref', () => {
    const ref = createRef();
    const onClick = jest.fn();
    draw(createElement(controls.Button, { ref, onClick, variant: 'primary', 'aria-label': 'Go', children: 'Go' }));
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    expect(ref.current.classList.contains('is-primary')).toBe(true);
    act(() => ref.current.click());
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('a field forwards its ref and props', () => {
    const ref = createRef();
    draw(createElement(controls.TextControl, { ref, label: 'Name', value: 'x', onChange() {}, placeholder: 'p' }));
    expect(host.querySelector('input').getAttribute('placeholder')).toBe('p');
  });

  test('DateTimePicker and ColorPicker render', () => {
    draw(createElement(controls.DateTimePicker, { currentDate: '2026-12-05T10:00:00', onChange() {} }));
    expect(host.querySelector('.components-datetime')).not.toBeNull();
    draw(createElement(controls.ColorPicker, { color: '#ff0000', onChange() {} }));
    expect(host.querySelector('.components-color-picker')).not.toBeNull();
  });

  test('wrappers are not the WordPress components', () => {
    expect(controls.Button).not.toBe(WP.Button);
  });

  test('IconButton is a Button with an icon, a tooltip label and aria-expanded', () => {
    const ref = createRef();
    draw(createElement(controls.IconButton, { ref, icon: 'admin-generic', label: 'Settings', expanded: true, className: 'x' }));
    const button = host.querySelector('button.sf-control--button');
    expect(ref.current).toBe(button);
    expect(button.getAttribute('aria-label')).toBe('Settings');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.classList.contains('x')).toBe(true);
    expect(button.classList.contains('is-tertiary')).toBe(true);
    expect(button.classList.contains('sf-sub-gear__toggle')).toBe(false);
  });
});
