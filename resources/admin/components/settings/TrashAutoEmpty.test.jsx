/**
 * The days field for the entries Trash shows only with automatic emptying on.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';

jest.mock('../../data/apiClient', () => ({
  apiClient: { post: jest.fn(() => Promise.resolve({})) },
}));

import AdvancedSettings from './AdvancedSettings';

global.IS_REACT_ACT_ENVIRONMENT = true;

const DAYS = 'Delete from the Trash after (days)';

test.each([
  [false, false],
  [true, true],
])('with automatic emptying %s the days field is shown: %s', (on, shown) => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(
    <AdvancedSettings
      settings={{ entries_trash_auto_empty: on, entries_trash_days: 14 }}
      updateSetting={() => {}}
      fieldErrors={{}}
    />
  ));
  expect(container.textContent).toContain('Empty the Trash automatically');
  expect(container.textContent).toContain('Off: entries stay in the Trash until you delete them.');
  expect(container.textContent.includes(DAYS)).toBe(shown);
  act(() => root.unmount());
  container.remove();
});
