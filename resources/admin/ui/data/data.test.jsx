import { act } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import { screen, fireEvent } from '@testing-library/dom';
import { DataTable, StatusBadge, KeyValueList, CodeBlock, FilterBar, ActiveFilters } from './index';
import { formFilterOptions } from '../../utils/formFilterOptions';

jest.mock('./data.scss', () => ({}));
window.HTMLElement.prototype.scrollIntoView = jest.fn();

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

describe('FilterBar', () => {
  const statusFilter = { id: 'status', label: 'Status', value: 'all', onChange: () => {}, options: [{ label: 'All', value: 'all' }, { label: 'Unread', value: 'unread' }] };
  const search = { id: 'q', label: 'Search', type: 'text', value: '', onChange: () => {} };
  const forms = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, title: i === 0 ? 'Legacy survey' : `Form ${String(i + 1).padStart(3, '0')}` }));

  test('inline layout is the default and has no cells', () => {
    draw(h(FilterBar, { filters: [statusFilter] }));
    const bar = host.querySelector('.sf-kit-filter-bar');
    expect(bar.classList.contains('sf-kit-filter-bar--stacked')).toBe(false);
    expect(host.querySelector('.sf-kit-filter-bar__cell')).toBeNull();
    expect(screen.getByLabelText('Status').tagName).toBe('SELECT');
  });

  test('stacked layout wraps each field in a cell and keeps each label tied to its field', () => {
    draw(h(FilterBar, { layout: 'stacked', filters: [statusFilter, { ...search, width: 200 }] }));
    expect(host.querySelector('.sf-kit-filter-bar').classList.contains('sf-kit-filter-bar--stacked')).toBe(true);
    const cells = host.querySelectorAll('.sf-kit-filter-bar__cell');
    expect(cells).toHaveLength(2);
    expect(cells[1].style.width).toBe('200px');
    expect(screen.getByLabelText('Status').tagName).toBe('SELECT');
    expect(screen.getByLabelText('Search').tagName).toBe('INPUT');
    expect(cells[0].contains(screen.getByLabelText('Status'))).toBe(true);
  });

  test('stacked supports select, combobox and text together', () => {
    draw(h(FilterBar, { layout: 'stacked', filters: [statusFilter, { id: 'form', label: 'Form', type: 'combobox', value: 'all', options: formFilterOptions([], 'all'), onChange: () => {} }, search] }));
    expect(screen.getByLabelText('Status').tagName).toBe('SELECT');
    expect(screen.getByRole('combobox', { name: 'Form' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Search' })).toBeTruthy();
  });

  test('a text filter reports what is typed', () => {
    const onChange = jest.fn();
    draw(h(FilterBar, { filters: [{ ...search, onChange }] }));
    act(() => {
      fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'abc' } });
    });
    expect(onChange).toHaveBeenCalledWith('abc');
  });

  test('Clear all filters shows only when onClear is given, and calls it', () => {
    draw(h(FilterBar, { filters: [statusFilter] }));
    expect(screen.queryByRole('button', { name: 'Clear all filters' })).toBeNull();
    const onClear = jest.fn();
    draw(h(FilterBar, { filters: [statusFilter], onClear }));
    act(() => screen.getByRole('button', { name: 'Clear all filters' }).click());
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  test('clearLabel renames the clear button', () => {
    draw(h(FilterBar, { filters: [statusFilter], onClear: () => {}, clearLabel: 'Zuruecksetzen' }));
    expect(screen.getByRole('button', { name: 'Zuruecksetzen' })).toBeTruthy();
  });

  test('a select reports its value', () => {
    const onChange = jest.fn();
    draw(h(FilterBar, { layout: 'stacked', filters: [{ ...statusFilter, onChange }] }));
    act(() => {
      fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'unread' } });
    });
    expect(onChange.mock.calls[0][0]).toBe('unread');
  });

  describe('combobox', () => {
    const mount = (value = 'all', onChange = jest.fn()) =>
      draw(h(FilterBar, { layout: 'stacked', filters: [{ id: 'form', label: 'Form', type: 'combobox', value, options: formFilterOptions(forms, value), onChange }] }));

    test('lists all 120 forms plus All forms, typing narrows, choosing sets the value', async () => {
      const onChange = jest.fn();
      mount('all', onChange);
      const input = screen.getByRole('combobox', { name: 'Form' });
      await act(async () => {
        fireEvent.focus(input);
        fireEvent.click(input);
      });
      expect(screen.getAllByRole('option')).toHaveLength(121);

      await act(async () => {
        fireEvent.change(input, { target: { value: 'legacy' } });
      });
      const matches = screen.getAllByRole('option');
      expect(matches).toHaveLength(1);
      expect(matches[0].textContent).toContain('Legacy survey (#1)');

      await act(async () => {
        fireEvent.click(matches[0]);
      });
      expect(onChange).toHaveBeenCalledWith('1');
    });

    test('clearing the choice reports an empty value', async () => {
      const onChange = jest.fn();
      mount('1', onChange);
      await act(async () => {
        screen.getByRole('button', { name: 'Reset' }).click();
      });
      expect(onChange).toHaveBeenCalledWith('');
    });
  });
});

describe('ActiveFilters', () => {
  const items = (onRemove = () => {}) => [
    { key: 'form', label: 'Form', value: 'Contact (#4)', onRemove },
    { key: 'status', label: 'Status', value: 'Unread', onRemove: () => {} },
  ];

  test('renders nothing when there are no items', () => {
    draw(h(ActiveFilters, { items: [], onClear: () => {} }));
    expect(host.innerHTML).toBe('');
    draw(h(ActiveFilters, {}));
    expect(host.innerHTML).toBe('');
  });

  test('shows each filter and a remove button named after it', () => {
    draw(h(ActiveFilters, { items: items() }));
    expect(screen.getByRole('group', { name: 'Active filters' })).toBeTruthy();
    expect([...host.querySelectorAll('.sf-active-filters__text')].map((n) => n.textContent)).toEqual(['Form: Contact (#4)', 'Status: Unread']);
    expect(screen.getByRole('button', { name: 'Remove filter: Form' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove filter: Status' })).toBeTruthy();
  });

  test('a remove button removes only its filter', () => {
    const onRemove = jest.fn();
    const other = jest.fn();
    draw(h(ActiveFilters, { items: [{ key: 'a', label: 'Form', value: 'x', onRemove }, { key: 'b', label: 'Status', value: 'y', onRemove: other }] }));
    act(() => screen.getByRole('button', { name: 'Remove filter: Form' }).click());
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  test('Clear all filters shows only with onClear and calls it', () => {
    draw(h(ActiveFilters, { items: items() }));
    expect(screen.queryByRole('button', { name: 'Clear all filters' })).toBeNull();
    const onClear = jest.fn();
    draw(h(ActiveFilters, { items: items(), onClear }));
    act(() => screen.getByRole('button', { name: 'Clear all filters' }).click());
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  test('a long value is kept whole in the text', () => {
    const value = 'Anfrage zur Verlaengerung der Mitgliedschaft im Verein fuer Gartenfreunde und Kleintierzuechter (#12)';
    draw(h(ActiveFilters, { items: [{ key: 'form', label: 'Formular', value, onRemove: () => {} }] }));
    expect(host.querySelector('.sf-active-filters__text').textContent).toBe(`Formular: ${value}`);
  });
});
