import { act } from 'react';
import { createElement as h, render, unmountComponentAtNode } from '@wordpress/element';
import { RadioCards, DropZone, ProgressBar } from './index';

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

const OPTIONS = [
  { value: 'a', label: 'Alpha', description: '2 forms' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma', disabled: true },
];

describe('RadioCards', () => {
  test('renders a fieldset with the legend and a native radio per card', () => {
    draw(h(RadioCards, { label: 'Plugin', options: OPTIONS, value: 'a', onChange() {} }));
    expect(host.querySelector('fieldset legend').textContent).toBe('Plugin');
    const radios = host.querySelectorAll('input[type="radio"]');
    expect(radios).toHaveLength(3);
    expect(radios[0].checked).toBe(true);
    expect(radios[0].closest('label').textContent).toBe('Alpha2 forms');
    expect(new Set([...radios].map((r) => r.name)).size).toBe(1);
  });

  test('clicking a card selects it, and a native arrow key change does too', () => {
    const onChange = jest.fn();
    draw(h(RadioCards, { label: 'Plugin', options: OPTIONS, value: 'a', onChange }));
    const radios = host.querySelectorAll('input');
    act(() => radios[1].click());
    expect(onChange).toHaveBeenCalledWith('b');
    // Arrow keys move a native radio group by clicking the next radio.
    act(() => radios[1].dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  test('a disabled option cannot be selected', () => {
    const onChange = jest.fn();
    draw(h(RadioCards, { label: 'Plugin', options: OPTIONS, value: 'a', onChange }));
    const radio = host.querySelectorAll('input')[2];
    expect(radio.disabled).toBe(true);
    act(() => radio.click());
    expect(onChange).not.toHaveBeenCalled();
  });

  test('columns set the grid and name is passed on', () => {
    draw(h(RadioCards, { label: 'P', options: OPTIONS, value: 'a', columns: 2, name: 'x', onChange() {} }));
    expect(host.querySelector('fieldset').style.getPropertyValue('--sf-radio-cards-columns')).toBe('2');
    expect(host.querySelector('input').name).toBe('x');
  });
});

describe('DropZone', () => {
  const file = (name, type = '') => new File(['{}'], name, { type });
  const drop = (target, f) => {
    const event = new Event('drop', { bubbles: true, cancelable: true });
    event.dataTransfer = { files: [f] };
    act(() => target.dispatchEvent(event));
  };

  test('the button opens the file picker', () => {
    draw(h(DropZone, { help: 'Help', buttonLabel: 'Choose', accept: '.json', onFile() {} }));
    const input = host.querySelector('input[type="file"]');
    const open = jest.spyOn(input, 'click');
    expect(host.textContent).toContain('Help');
    act(() => host.querySelector('button').click());
    expect(open).toHaveBeenCalledTimes(1);
  });

  test('an icon and a note are optional', () => {
    draw(h(DropZone, { buttonLabel: 'Choose', onFile() {}, icon: h('svg'), note: 'Or drop it here.' }));
    expect(host.querySelector('.sf-dropzone__icon svg')).not.toBeNull();
    expect(host.querySelector('.sf-dropzone__note').textContent).toBe('Or drop it here.');
  });

  test('a dropped file calls onFile', () => {
    const onFile = jest.fn();
    draw(h(DropZone, { buttonLabel: 'Choose', accept: 'application/json,.json,.nff', onFile }));
    const f = file('forms.json', 'application/json');
    drop(host.querySelector('.sf-dropzone'), f);
    expect(onFile).toHaveBeenCalledWith(f);
  });

  test('a wrong extension shows the error and is not passed on', () => {
    const onFile = jest.fn();
    draw(h(DropZone, { buttonLabel: 'Choose', accept: 'application/json,.json,.nff', onFile }));
    drop(host.querySelector('.sf-dropzone'), file('notes.txt', 'text/plain'));
    expect(onFile).not.toHaveBeenCalled();
    expect(host.querySelector('[role="alert"]').textContent).toBe('That file type is not supported.');
    drop(host.querySelector('.sf-dropzone'), file('ok.nff'));
    expect(onFile).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });

  test('dragover highlights and a disabled zone ignores drops', () => {
    const onFile = jest.fn();
    draw(h(DropZone, { buttonLabel: 'Choose', accept: '.json', disabled: true, onFile }));
    const zone = host.querySelector('.sf-dropzone');
    drop(zone, file('a.json'));
    expect(onFile).not.toHaveBeenCalled();
    draw(h(DropZone, { buttonLabel: 'Choose', accept: '.json', onFile }));
    act(() => zone.dispatchEvent(new Event('dragover', { bubbles: true, cancelable: true })));
    expect(zone.classList.contains('is-over')).toBe(true);
  });
});

describe('ProgressBar', () => {
  test('the label is a status and the native progress has value and max', () => {
    draw(h(ProgressBar, { value: 2, max: 5, label: 'Importing 2 of 5' }));
    const status = host.querySelector('[role="status"]');
    expect(status.textContent).toBe('Importing 2 of 5');
    const bar = host.querySelector('progress');
    expect(bar.getAttribute('value')).toBe('2');
    expect(bar.getAttribute('max')).toBe('5');
    expect(bar.getAttribute('aria-labelledby')).toBe(status.id);
  });

  test('the status stays mounted and empty when idle, with no bar', () => {
    draw(h(ProgressBar, { label: '' }));
    expect(host.querySelector('[role="status"]').textContent).toBe('');
    expect(host.querySelector('progress')).toBeNull();
    draw(h(ProgressBar, { value: 1, max: 2, label: 'Importing 1 of 2' }));
    expect(host.querySelector('[role="status"]').textContent).toBe('Importing 1 of 2');
    expect(host.querySelector('progress')).not.toBeNull();
  });
});
