import { act } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import { DataTable, StatusBadge, KeyValueList, CodeBlock } from './index';

jest.mock('./data.scss', () => ({}));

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

const columns = [
  { key: 'a', label: 'Alpha' },
  { key: 'b', label: 'Beta', render: (row) => `b-${row.b}` },
];
const rows = [
  { id: 1, a: 'one', b: 1 },
  { id: 2, a: 'two', b: 2 },
];

describe('DataTable', () => {
  test('renders caption, headers and rows', () => {
    draw(h(DataTable, { columns, rows, caption: 'My table' }));
    expect(host.querySelector('caption').textContent).toBe('My table');
    expect([...host.querySelectorAll('th[scope="col"]')].map((th) => th.textContent)).toEqual(['Alpha', 'Beta']);
    expect(host.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(host.querySelector('tbody tr td:nth-child(2)').textContent).toBe('b-1');
  });

  test('loading shows five skeleton rows and no data', () => {
    draw(h(DataTable, { columns, rows, loading: true }));
    expect(host.querySelectorAll('.sf-data-table-kit__skeleton-row')).toHaveLength(5);
    expect(host.textContent).not.toContain('one');
  });

  test('empty shows the node in one full-width cell', () => {
    draw(h(DataTable, { columns, rows: [], empty: h('p', null, 'Nothing') }));
    const cell = host.querySelector('tbody td');
    expect(cell.getAttribute('colspan')).toBe('2');
    expect(cell.textContent).toBe('Nothing');
  });

  test('a row opens on click and on Enter and Space, and is labelled by its first cells', () => {
    const onRowClick = jest.fn();
    draw(h(DataTable, { columns, rows, onRowClick }));
    const row = host.querySelector('tbody tr');
    expect(row.tabIndex).toBe(0);
    expect(row.getAttribute('aria-label')).toBe('Open one, b-1');
    act(() => row.click());
    expect(onRowClick).toHaveBeenLastCalledWith(rows[0]);
    act(() => {
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    act(() => {
      row.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    });
    expect(onRowClick).toHaveBeenCalledTimes(3);
  });

  test('rows are not focusable without onRowClick', () => {
    draw(h(DataTable, { columns, rows }));
    expect(host.querySelector('tbody tr').getAttribute('tabindex')).toBeNull();
  });
});

describe('StatusBadge', () => {
  test('tone and narrow classes', () => {
    draw(h(StatusBadge, { tone: 'danger', narrow: true }, 'Error'));
    const badge = host.querySelector('.sf-status-badge');
    expect(badge.classList.contains('sf-status-badge--danger')).toBe(true);
    expect(badge.classList.contains('sf-status-badge--narrow')).toBe(true);
    expect(badge.textContent).toBe('Error');
  });

  test('defaults to neutral and not narrow', () => {
    draw(h(StatusBadge, null, 'Idle'));
    const badge = host.querySelector('.sf-status-badge');
    expect(badge.classList.contains('sf-status-badge--neutral')).toBe(true);
    expect(badge.classList.contains('sf-status-badge--narrow')).toBe(false);
  });
});

describe('KeyValueList', () => {
  test('skips items with an empty value', () => {
    draw(h(KeyValueList, { items: [{ label: 'A', value: 'x' }, { label: 'B', value: '' }, { label: 'C', value: null }, { label: 'D', value: 0 }] }));
    expect([...host.querySelectorAll('dt')].map((dt) => dt.textContent)).toEqual(['A', 'D']);
  });
});

describe('CodeBlock', () => {
  test('Copy writes to the clipboard and announces Copied', async () => {
    const writeText = jest.fn().mockResolvedValue();
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
    draw(h(CodeBlock, { code: 'abc', label: 'Error' }));
    expect(host.querySelector('[role="status"]').textContent).toBe('');
    await act(async () => {
      [...host.querySelectorAll('button')].find((b) => b.textContent === 'Copy').click();
    });
    expect(writeText).toHaveBeenCalledWith('abc');
    expect(host.querySelector('[role="status"]').textContent).toBe('Copied');
  });
}
  test('falls back and says so when the clipboard is unavailable', async () => {
    Object.defineProperty(window.navigator, 'clipboard', { value: undefined, configurable: true });
    document.execCommand = jest.fn().mockReturnValue(false);
    draw(h(CodeBlock, { code: 'abc' }));
    await act(async () => {
      [...host.querySelectorAll('button')].find((b) => b.textContent === 'Copy').click();
    });
    expect(document.execCommand).toHaveBeenCalledWith('copy');
    expect(host.querySelector('[role="status"]').textContent).toContain('Could not copy');
  });
});
