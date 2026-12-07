/**
 * Changing a setting back to what it was leaves the form clean.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import useSettingsState from './useSettingsState';
import { withClient } from '../../../tests/js/queryWrapper';

jest.mock('@wordpress/api-fetch', () => Object.assign(jest.fn(), { use: jest.fn() }));
global.IS_REACT_ACT_ENVIRONMENT = true;

test('an edit that is put back clears the changed flag', () => {
  let state;
  const Probe = () => {
    state = useSettingsState();
    return null;
  };
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() => root.render(withClient(<Probe />)));
  act(() => state.updateSetting('ext_webhooks_signing_secret', 'x'.repeat(40)));
  expect(state.hasChanges).toBe(true);
  act(() => state.updateSetting('ext_webhooks_signing_secret', undefined));
  expect(state.hasChanges).toBe(false);
  act(() => root.unmount());
});
