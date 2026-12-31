import { act } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import { Card, Field, FieldGrid, SwitchRow, AdvancedCard, DangerZone, InlineNotice, SegmentedChoice } from './index';
import { SelectControl } from '../controls';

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
const h = createElement;

describe('settings layout kit', () => {
  test('Card renders title, description, actions and body', () => {
    draw(h(Card, { title: 'T', description: 'D', actions: h('button', null, 'Act') }, h('p', null, 'Body')));
    expect(host.querySelector('.sf-card__title').textContent).toBe('T');
    expect(host.querySelector('.sf-card__description').textContent).toBe('D');
    expect(host.querySelector('.sf-card__actions button').textContent).toBe('Act');
    expect(host.querySelector('.sf-card__body p').textContent).toBe('Body');
  });

  test('Card section is named by its title', () => {
    draw(h(Card, { title: 'My title' }, 'x'));
    const section = host.querySelector('section');
    expect(document.getElementById(section.getAttribute('aria-labelledby')).textContent).toBe('My title');
  });

  test('Field wires label and help to the control', () => {
    draw(h(Field, { label: 'Name', help: 'Helpful', id: 'n' }, h(SelectControl, { value: 'a', options: [{ label: 'A', value: 'a' }], onChange() {} })));
    expect(host.querySelector('label').getAttribute('for')).toBe('n');
    const select = host.querySelector('select#n');
    expect(select).not.toBeNull();
    const note = host.querySelector('.sf-field__help');
    expect(select.getAttribute('aria-describedby')).toBe(note.id);
    expect(select.getAttribute('aria-invalid')).toBeNull();
  });

  test('Field error replaces help and marks the control invalid', () => {
    draw(h(Field, { label: 'Name', help: 'Helpful', error: 'Bad', id: 'n', required: true }, h(SelectControl, { value: 'a', options: [{ label: 'A', value: 'a' }], onChange() {} })));
    expect(host.querySelector('.sf-field__help')).toBeNull();
    const err = host.querySelector('.sf-field__error');
    expect(err.textContent).toBe('Bad');
    const select = host.querySelector('select');
    expect(select.getAttribute('aria-describedby')).toBe(err.id);
    expect(select.getAttribute('aria-invalid')).toBe('true');
  });

  test('FieldGrid passes wide to a Field', () => {
    draw(h(FieldGrid, null, h(Field, { label: 'A', wide: true }, h(SelectControl, { options: [], onChange() {} })), h(Field, { label: 'B' }, h(SelectControl, { options: [], onChange() {} }))));
    const fields = host.querySelectorAll('.sf-field-grid > .sf-field');
    expect(fields[0].classList.contains('sf-field--wide')).toBe(true);
    expect(fields[1].classList.contains('sf-field--wide')).toBe(false);
  });

  test('SwitchRow toggles on label click and names the switch', () => {
    const onChange = jest.fn();
    draw(h(SwitchRow, { label: 'Enable it', help: 'About it', checked: false, onChange }));
    const input = host.querySelector('input[type=checkbox]');
    const label = host.querySelector('label');
    expect(label.getAttribute('for')).toBe(input.id);
    expect(label.textContent).toBe('Enable it');
    expect(input.getAttribute('aria-describedby')).toBe(host.querySelector('.components-toggle-control__help').parentNode.id);
    act(() => label.click());
    expect(onChange).toHaveBeenCalledWith(true);
  });

  test('AdvancedCard starts closed and toggles by click and keyboard', () => {
    draw(h(AdvancedCard, null, h('p', null, 'Inner')));
    const btn = host.querySelector('button.sf-card__toggle');
    expect(btn.textContent).toBe('Advanced');
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector('.sf-card__body').hidden).toBe(true);
    act(() => btn.click());
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelector('.sf-card__body').hidden).toBe(false);
    // A button fires click for Enter and Space; assert it is a real button.
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.type).toBe('button');
    act(() => btn.click());
    expect(btn.getAttribute('aria-expanded')).toBe('false');
  });

  test('AdvancedCard defaultOpen', () => {
    draw(h(AdvancedCard, { defaultOpen: true, title: 'More' }, 'x'));
    expect(host.querySelector('button').getAttribute('aria-expanded')).toBe('true');
  });

  test('DangerZone is a danger card titled Danger zone', () => {
    draw(h(DangerZone, null, 'x'));
    expect(host.querySelector('.sf-card--danger')).not.toBeNull();
    expect(host.querySelector('.sf-card__title').textContent).toBe('Danger zone');
  });
});

describe('InlineNotice', () => {
  test.each([
    ['info', 'status'],
    ['success', 'status'],
    ['warning', null],
    ['error', 'alert'],
  ])('%s has its class and role', (status, role) => {
    draw(h(InlineNotice, { status }, 'Msg'));
    const el = host.querySelector('.sf-inline-notice');
    expect(el.classList.contains(`sf-inline-notice--${status}`)).toBe(true);
    expect(el.getAttribute('role')).toBe(role);
    expect(el.textContent).toBe('Msg');
  });

  test('renders actions', () => {
    draw(h(InlineNotice, { actions: h('button', null, 'Go') }, 'Msg'));
    expect(host.querySelector('.sf-inline-notice__actions button').textContent).toBe('Go');
  });
});

describe('SegmentedChoice', () => {
  test('disabled turns off every option and ignores keys', () => {
    const onChange = jest.fn();
    const options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
    draw(h(SegmentedChoice, { label: 'L', value: 'a', options, onChange, disabled: true }));
    const buttons = [...host.querySelectorAll('[role="radio"]')];
    expect(buttons.map((button) => button.getAttribute('aria-disabled'))).toEqual(['true', 'true']);
    act(() => {
      buttons[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      buttons[1].click();
    });
    expect(onChange).not.toHaveBeenCalled();
  });
});
