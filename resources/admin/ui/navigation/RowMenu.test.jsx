import { act } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import { screen, fireEvent } from '@testing-library/dom';
import RowMenu from './RowMenu';

jest.mock('./row-menu.scss', () => ({}));

global.IS_REACT_ACT_ENVIRONMENT = true;

let host;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
});
afterEach(() => {
  unmountComponentAtNode(host);
  host.remove();
});

const h = createElement;
const draw = (el) => act(() => render(el, host));
const toggle = (name = 'More actions') => screen.getByRole('button', { name });
const open = async (name) => {
  await act(async () => {
    fireEvent.click(toggle(name));
  });
};
const names = () => screen.getAllByRole('menuitem').map((i) => i.textContent);

describe('RowMenu', () => {
  test('has a default accessible name and a custom one', () => {
    draw(h(RowMenu, { items: [{ key: 'a', label: 'A' }] }));
    expect(toggle()).toBeTruthy();
    draw(h(RowMenu, { label: 'More actions for entry #3', items: [{ key: 'a', label: 'A' }] }));
    expect(toggle('More actions for entry #3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull();
  });

  test('renders nothing when there are no items or only falsy ones', () => {
    draw(h(RowMenu, { items: [] }));
    expect(host.innerHTML).toBe('');
    draw(h(RowMenu, { items: [false, null, undefined, 0 && 'x'] }));
    expect(host.innerHTML).toBe('');
    draw(h(RowMenu, {}));
    expect(host.innerHTML).toBe('');
  });

  test('is closed until the button is used, then lists its items', async () => {
    draw(h(RowMenu, { items: [{ key: 'a', label: 'First' }, { key: 'b', label: 'Second' }] }));
    expect(screen.queryByRole('menuitem')).toBeNull();
    await open();
    expect(names()).toEqual(['First', 'Second']);
  });

  test('falsy items are skipped', async () => {
    draw(h(RowMenu, { items: [{ key: 'a', label: 'First' }, false, null, { key: 'b', label: 'Second' }] }));
    await open();
    expect(names()).toEqual(['First', 'Second']);
  });

  test('a disabled item is disabled and does not call onClick', async () => {
    const onClick = jest.fn();
    draw(h(RowMenu, { items: [{ key: 'a', label: 'Locked', disabled: true, onClick }] }));
    await open();
    const item = screen.getByRole('menuitem', { name: 'Locked' });
    expect(item.getAttribute('aria-disabled') === 'true' || item.disabled).toBe(true);
    await act(async () => {
      fireEvent.click(item);
    });
    expect(onClick).not.toHaveBeenCalled();
  });

  test('choosing an item calls its onClick once and closes the menu', async () => {
    const onClick = jest.fn();
    draw(h(RowMenu, { items: [{ key: 'a', label: 'Go', onClick }] }));
    await open();
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Go' }));
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  test('an item without onClick closes the menu without error', async () => {
    draw(h(RowMenu, { items: [{ key: 'a', label: 'Nothing' }] }));
    await open();
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem'));
    });
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  test('clicks on the button and on items do not reach the row', async () => {
    const rowClick = jest.fn();
    const onClick = jest.fn();
    draw(h('div', { onClick: rowClick }, h(RowMenu, { items: [{ key: 'a', label: 'Go', onClick }] })));
    await open();
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Go' }));
    });
    expect(onClick).toHaveBeenCalled();
    expect(rowClick).not.toHaveBeenCalled();
  });

  test('a busy menu is marked busy and does not open', async () => {
    draw(h(RowMenu, { busy: true, items: [{ key: 'a', label: 'Go' }] }));
    expect(toggle().classList.contains('is-busy')).toBe(true);
    await open();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  test('a long label stays whole in the item', async () => {
    const label = 'Dauerhaft loeschen und alle zugehoerigen Anhaenge entfernen';
    draw(h(RowMenu, { items: [{ key: 'a', label }] }));
    await open();
    expect(names()).toEqual([label]);
  });
});
