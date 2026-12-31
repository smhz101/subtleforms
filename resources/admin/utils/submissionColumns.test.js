import { readVisibleColumns, saveVisibleColumns } from './submissionColumns';

beforeEach(() => localStorage.clear());

it('uses the default list when nothing, or something broken, is saved', () => {
  expect(readVisibleColumns(['id'])).toEqual(['id']);
  localStorage.setItem('sf_visible_cols', '{oops');
  expect(readVisibleColumns(['id'])).toEqual(['id']);
});

it('keeps a list saved before 2.18.0 and shows the entry number after the sender', () => {
  localStorage.setItem('sf_visible_cols', JSON.stringify(['id', 'browser', 'actions']));
  expect(readVisibleColumns([])).toEqual(['id', 'number', 'browser', 'actions']);
});

it('adds nothing to an old list without the first column', () => {
  localStorage.setItem('sf_visible_cols', JSON.stringify(['status']));
  expect(readVisibleColumns([])).toEqual(['status']);
});

it('leaves the entry number out once the person unticked it', () => {
  saveVisibleColumns(['id', 'status']);
  expect(readVisibleColumns([])).toEqual(['id', 'status']);
});
