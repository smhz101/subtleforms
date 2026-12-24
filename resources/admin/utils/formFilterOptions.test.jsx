/**
 * Options of the Submissions Form filter: every form is listed (not only the
 * newest 20), forms with the same title can be told apart and a form chosen
 * before the list loads stays visible.
 */
import { buildFormOptions, formFilterOptions } from './formFilterOptions';

const forms = Array.from({ length: 120 }, (_, i) => ({
  id: i + 1,
  title: i === 0 ? 'Legacy survey' : `Form ${String(i + 1).padStart(3, '0')}`,
}));

describe('buildFormOptions', () => {
  test('options are All forms first, then every form with its id', () => {
    const options = buildFormOptions([
      { id: 4, title: 'Contact' },
      { id: 9, title: '' },
    ]);
    expect(options.map((o) => o.label)).toEqual(['All forms', 'Contact (#4)', '(no title) (#9)']);
    expect(options.map((o) => o.value)).toEqual(['all', '4', '9']);
  });

  test('lists all 120 forms plus All forms', () => {
    const options = buildFormOptions(forms);
    expect(options).toHaveLength(121);
    expect(options[1]).toEqual({ label: 'Legacy survey (#1)', value: '1' });
  });

  test('two forms with the same title differ by id', () => {
    const labels = buildFormOptions([{ id: 1, title: 'Contact' }, { id: 2, title: 'Contact' }]).map((o) => o.label);
    expect(labels).toEqual(['All forms', 'Contact (#1)', 'Contact (#2)']);
  });

  test('values are strings', () => {
    expect(buildFormOptions([{ id: 3, title: 'A' }])[1].value).toBe('3');
  });

  test('no forms, or a bad value, leaves only All forms', () => {
    expect(buildFormOptions([])).toEqual([{ label: 'All forms', value: 'all' }]);
    expect(buildFormOptions(undefined)).toHaveLength(1);
    expect(buildFormOptions(null)).toHaveLength(1);
  });
});

describe('formFilterOptions', () => {
  test('a known value leaves the options as they are', () => {
    expect(formFilterOptions(forms, '5')).toEqual(buildFormOptions(forms));
    expect(formFilterOptions(forms, 'all')).toEqual(buildFormOptions(forms));
  });

  test('a form chosen before the forms load stays in the list', () => {
    const options = formFilterOptions([], '42');
    expect(options).toEqual([
      { label: 'All forms', value: 'all' },
      { label: 'Form #42', value: '42' },
    ]);
  });

  test('once the forms load the chosen form shows its title', () => {
    const options = formFilterOptions([{ id: 42, title: 'Contact' }], '42');
    expect(options.filter((o) => o.value === '42')).toEqual([{ label: 'Contact (#42)', value: '42' }]);
  });
});
