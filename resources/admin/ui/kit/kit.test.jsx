/**
 * The admin UI kit: each export renders the markup the Submissions list uses,
 * and window.SubtleFormsExtend.ui hands out the same components.
 */
jest.mock('../../components/DataTable.scss', () => ({}));
jest.mock('../../components/IconAction.scss', () => ({}));
jest.mock('../../components/ActionBar.scss', () => ({}));
jest.mock('../../components/entry/entry.scss', () => ({}));
jest.mock('../../components/TableSkeleton', () => () => null);
jest.mock('../../hooks/usePhoneLayout', () => () => false);
jest.mock('../Icon', () => {
  const stub = () => null;
  const Icon = new Proxy({}, { get: () => stub });
  return { __esModule: true, default: Icon, Icon };
});
import { act } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import { fireEvent } from '@testing-library/dom';
import * as kit from './index';
import { exposeUi } from './expose';

beforeAll(() => {
  window.matchMedia =
    window.matchMedia ||
    (() => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }));
});

let host;
beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
});
afterEach(() => {
  act(() => unmountComponentAtNode(host));
  host.remove();
});
const draw = (node) => act(() => render(node, host));

describe('small pieces', () => {
  test('Avatar draws the first letter, Anonymous without a name', () => {
    draw(createElement(kit.Avatar, { name: ' ann' }));
    expect(host.querySelector('.sf-sub-entry__avatar').textContent).toBe('A');
    draw(createElement(kit.Avatar, {}));
    expect(host.querySelector('.sf-sub-entry__avatar').textContent).toBe('A');
  });

  test('StatusChip uses the pill classes', () => {
    draw(createElement(kit.StatusChip, { tone: 'success', label: 'Sent' }));
    expect(host.querySelector('span').className).toBe('sf-pill sf-pill--dot sf-pill--success');
    draw(createElement(kit.StatusChip, { label: 'Step 2 of 3' }));
    expect(host.querySelector('span').className).toBe('sf-pill sf-pill--dot');
  });

  test('RelativeTime is a time element with the full date in the tooltip', () => {
    draw(createElement(kit.RelativeTime, { date: '2026-12-02 08:38:00' }));
    const time = host.querySelector('time.sf-sub-time');
    expect(time.getAttribute('datetime')).toBe('2026-12-02 08:38:00');
    expect(time.getAttribute('title')).toContain('2026');
  });

  test('EmptyState draws title, text and action', () => {
    draw(createElement(kit.EmptyState, { title: 'None', text: 'Nothing', action: createElement('button', null, 'Go') }));
    expect(host.querySelector('.sf-empty__title').textContent).toBe('None');
    expect(host.querySelector('.sf-empty__text').textContent).toBe('Nothing');
    expect(host.querySelector('.sf-empty__actions button')).not.toBeNull();
  });

  test('ListToolbar draws both sides', () => {
    draw(createElement(kit.ListToolbar, { left: 'L', right: 'R' }));
    expect(host.querySelector('.sf-action-bar__left').textContent).toBe('L');
    expect(host.querySelector('.sf-action-bar__right').textContent).toBe('R');
  });

  test('FilterSelect, SearchInput and IconButton render', () => {
    draw(
      createElement('div', null,
        createElement(kit.FilterSelect, { label: 'Form', value: 'a', options: [{ label: 'A', value: 'a' }], onChange() {} }),
        createElement(kit.SearchInput, { value: '', onChange() {}, placeholder: 'Find' }),
        createElement(kit.IconButton, { icon: 'admin-generic', label: 'Settings', onClick() {} })
      )
    );
    expect(host.querySelector('.sf-filter-control')).not.toBeNull();
    expect(host.querySelector('.components-search-control')).not.toBeNull();
    expect(host.querySelector('.components-search-control.sf-search-input')).not.toBeNull();
    expect(host.querySelector('button.sf-control--button').getAttribute('aria-label')).toBe('Settings');
  });
});

describe('Pagination', () => {
  test('reads the range and pages', () => {
    const onChange = jest.fn();
    draw(createElement(kit.Pagination, { page: 2, perPage: 20, total: 45, onChange, onPerPage() {} }));
    expect(host.querySelector('.sf-data-table__pagination')).not.toBeNull();
    expect(host.textContent).toContain('21–40 of 45');
    expect(host.textContent).toContain('Page 2 of 3');
    fireEvent.click(host.querySelector('button[aria-label="Next page"]'));
    expect(onChange).toHaveBeenCalledWith(3);
  });
});

describe('ListTable', () => {
  const columns = [
    { key: 'name', label: 'Visitor', sortable: true, render: (name) => `Hi ${name}` },
    { key: 'form', label: 'Form' },
  ];
  const rows = [
    { slug: 'a', name: 'Ann', form: 'Contact' },
    { slug: 'b', name: 'Bob', form: 'Quote' },
  ];

  test('draws the list wrapper, header, rows and active row', () => {
    const onSort = jest.fn();
    const onRowClick = jest.fn();
    draw(
      createElement(kit.ListTable, {
        columns, rows, rowKey: 'slug', activeRowKey: 'b', onRowClick, onSort, sort: { key: 'name', direction: 'asc' },
        footer: createElement('i', { className: 'foot' }),
      })
    );
    expect(host.querySelector('.sf-submissions-table .sf-data-table')).not.toBeNull();
    const th = host.querySelectorAll('th.sf-data-table__th');
    expect(th[0].textContent).toBe('Visitor');
    expect(th[0].className).toContain('is-sorted');
    expect(th[0].getAttribute('aria-sort')).toBe('ascending');
    const trs = host.querySelectorAll('tr.sf-data-table__row');
    expect(trs).toHaveLength(2);
    expect(trs[0].textContent).toContain('Hi Ann');
    expect(trs[1].className).toContain('sf-submissions-table__row--reading');
    expect(trs[0].className).not.toContain('--reading');
    expect(host.querySelector('.sf-submissions-table > .foot')).not.toBeNull();
    fireEvent.click(trs[1]);
    expect(onRowClick.mock.calls[0][0].id).toBe('b');
    fireEvent.click(th[0]);
    expect(onSort).toHaveBeenCalledWith('name', 'desc');
  });

  test('checkbox column and the bulk bar appear with onSelect', () => {
    const onSelect = jest.fn();
    draw(
      createElement(kit.ListTable, {
        columns, rows: [{ id: 1, name: 'Ann' }, { id: 2, name: 'Bob' }], selected: [1], onSelect,
        bulkActions: [{ key: 'del', label: 'Delete', isDestructive: true, onClick() {} }],
      })
    );
    expect(host.querySelectorAll('td.sf-data-table__check-cell')).toHaveLength(2);
    expect(host.querySelector('.sf-data-table__bulk-actions').textContent).toContain('1 selected');
    expect(host.querySelector('tr.sf-data-table__row--selected')).not.toBeNull();
  });

  test('empty draws the empty node', () => {
    draw(createElement(kit.ListTable, { columns, rows: [], empty: createElement(kit.EmptyState, { title: 'Nope' }) }));
    expect(host.querySelector('.sf-data-table__empty .sf-empty__title').textContent).toBe('Nope');
  });

  test('density and compact add the list modifier classes', () => {
    draw(createElement(kit.ListTable, { columns, rows, density: 'compact' }));
    expect(host.firstChild.className).toBe('sf-submissions-table sf-submissions-table--compact');
  });
});

describe('SplitPanel', () => {
  test('draws the list and a closed pane', () => {
    draw(createElement(kit.SplitPanel, { list: 'LIST', title: 'T' }, 'BODY'));
    expect(host.querySelector('.sf-inbox.sf-inbox--right').className).not.toContain('is-open');
    expect(host.querySelector('.sf-inbox__list').textContent).toBe('LIST');
    expect(host.querySelector('aside.sf-inbox__pane').getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('.sf-inbox-entry')).toBeNull();
  });

  test('open pane has the entry heading, actions, close and body', () => {
    const onClose = jest.fn();
    draw(
      createElement(kit.SplitPanel, {
        open: true, list: 'LIST', title: 'Ann', subtitle: 'Contact', onClose, actions: createElement('b', { className: 'act' }),
      }, 'BODY')
    );
    expect(host.querySelector('.sf-inbox').className).toContain('is-open');
    expect(host.querySelector('.sf-inbox-entry__heading h2').textContent).toBe('Ann');
    expect(host.querySelector('.sf-inbox-entry__heading p').textContent).toBe('Contact');
    expect(host.querySelector('.sf-inbox-entry__bar .act')).not.toBeNull();
    expect(host.querySelector('.sf-inbox-entry__body').textContent).toBe('BODY');
    fireEvent.click(host.querySelector('button[aria-label="Close"]'));
    expect(onClose).toHaveBeenCalled();
  });

  test('without a title the children draw their own panel; "off" has no pane', () => {
    draw(createElement(kit.SplitPanel, { open: true, list: 'L' }, createElement('i', { className: 'own' })));
    expect(host.querySelector('.sf-inbox__pane .own')).not.toBeNull();
    draw(createElement(kit.SplitPanel, { position: 'off', list: 'L' }));
    expect(host.querySelector('.sf-inbox--off')).not.toBeNull();
    expect(host.querySelector('.sf-inbox__pane')).toBeNull();
  });
});

describe('PanelHeader and PanelActions', () => {
  test('PanelHeader draws the title and the meta line', () => {
    draw(createElement(kit.PanelHeader, { title: 'Ann', meta: 'Received today' }));
    expect(host.querySelector('.sf-inbox-entry__heading h2').textContent).toBe('Ann');
    expect(host.querySelector('.sf-inbox-entry__heading p').textContent).toBe('Received today');
  });

  test('PanelActions draws browse buttons, actions and the trash button', () => {
    const calls = [];
    draw(
      createElement(kit.PanelActions, {
        onClose: () => calls.push('close'),
        onPrev: () => calls.push('prev'),
        onNext: () => calls.push('next'),
        canNext: false,
        actions: [{ key: 'a', label: 'Star', pressed: true, onClick: () => calls.push('star') }],
        onDelete: () => calls.push('del'),
        deleteLabel: 'Move to Trash',
      })
    );
    expect(host.querySelectorAll('.sf-sub-toolbar__group')).toHaveLength(2);
    fireEvent.click(host.querySelector('button[aria-label="Close"]'));
    fireEvent.click(host.querySelector('button[aria-label="Previous"]'));
    fireEvent.click(host.querySelector('button[aria-label="Next"]'));
    fireEvent.click(host.querySelector('button[aria-pressed="true"]'));
    fireEvent.click(host.querySelector('button[aria-label="Move to Trash"]'));
    expect(calls).toEqual(['close', 'prev', 'star', 'del']);
    expect(host.querySelector('button.is-destructive')).not.toBeNull();
  });

  test('PanelActions draws only the navigation buttons that have a callback', () => {
    draw(createElement(kit.PanelActions, { onNext() {} }));
    expect(host.querySelector('button[aria-label="Previous"]')).toBeNull();
    expect(host.querySelector('button[aria-label="Next"]')).not.toBeNull();
  });

  test('SplitPanel renders meta and toolbar in the heading bar', () => {
    draw(
      createElement(kit.SplitPanel, {
        open: true, list: 'L', title: 'Ann', meta: 'Received today',
        toolbar: createElement(kit.PanelActions, { onClose() {}, onDelete() {} }),
      }, 'BODY')
    );
    expect(host.querySelector('.sf-inbox-entry__heading p').textContent).toBe('Received today');
    expect(host.querySelector('.sf-inbox-entry__bar .sf-sub-toolbar')).not.toBeNull();
  });
});

describe('IconAction', () => {
  test('is the row icon button', () => {
    draw(createElement(kit.IconAction, { label: 'Delete', icon: null, isDestructive: true, onClick() {} }));
    const button = host.querySelector('button.sf-icon-action.is-destructive');
    expect(button.getAttribute('aria-label')).toBe('Delete');
  });
});

describe('window.SubtleFormsExtend.ui', () => {
  test('hands out the kit components, not copies', () => {
    const target = exposeUi({});
    ['ListTable', 'ListToolbar', 'FilterSelect', 'SearchInput', 'IconButton', 'BulkBar', 'Pagination', 'PageNumbers', 'SplitPanel', 'Avatar', 'StatusChip', 'RelativeTime', 'EmptyState', 'PanelHeader', 'PanelActions', 'IconAction', 'Modal', 'ConfirmModal', 'useConfirm', 'useNotices', 'useSettingsSave', 'Button', 'TextControl', 'TextareaControl', 'NumberControl', 'SelectControl', 'ComboboxControl', 'CheckboxControl', 'RadioControl', 'ToggleControl', 'DateTimePicker', 'ColorPicker', 'Card', 'Field', 'FieldGrid', 'SwitchRow', 'AdvancedCard', 'DangerZone', 'InlineNotice', 'RadioCards', 'DropZone', 'ProgressBar', 'DataTable', 'StatusBadge', 'KeyValueList', 'CodeBlock', 'SecretField', 'SegmentedChoice', 'FilterBar', 'ActiveFilters', 'RowMenu', 'EntryBar', 'EntryHeader', 'AnswerList', 'StepAnswers', 'QuestionAnswers', 'ActivitySummary'].forEach((name) => {
      expect(target.ui[name]).toBe(kit[name]);
    });
    expect(Object.keys(target.ui)).toHaveLength(59);
    expect(window.SubtleFormsExtend.ui.ListTable).toBe(kit.ListTable);
  });
});
