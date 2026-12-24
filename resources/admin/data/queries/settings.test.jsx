/**
 * useSettings hands back the settings themselves, while the cache keeps the
 * whole `{ success, data }` answer that useSettingsState and the preload read.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { testClient } from '../../../../tests/js/queryWrapper';
import { fakeServer, settingsAnswer } from '../../../../tests/js/fakeServer';
import { queryKeys } from '../queryKeys';
import { useSettings } from './settings';

global.IS_REACT_ACT_ENVIRONMENT = true;

const SETTINGS = { delete_behavior: 'hard', autosave_enabled: false, autosave_interval: 45 };
const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });

let host;
let root;
let seen;
function Probe() {
  seen = useSettings().data;
  return null;
}
async function mount(client) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(<QueryClientProvider client={client}><Probe /></QueryClientProvider>));
  await flush();
}
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  seen = undefined;
});

test('data is the settings object and the cache keeps the whole answer', async () => {
  const calls = fakeServer(() => settingsAnswer(SETTINGS));
  const client = testClient();
  await mount(client);
  expect(calls.map((c) => c.path)).toEqual(['/subtleforms/v1/settings']);
  expect(seen).toEqual(SETTINGS);
  expect(seen.delete_behavior).toBe('hard');
  expect(client.getQueryData(queryKeys.settings.general())).toEqual({ success: true, data: SETTINGS });
});

test('a preloaded cache is unwrapped too, without a request', async () => {
  const calls = fakeServer(() => settingsAnswer({}));
  const client = testClient({ queries: { staleTime: Infinity } });
  client.setQueryData(queryKeys.settings.general(), { success: true, data: SETTINGS });
  await mount(client);
  expect(calls).toHaveLength(0);
  expect(seen).toEqual(SETTINGS);
  expect(client.getQueryData(queryKeys.settings.general())).toEqual({ success: true, data: SETTINGS });
});

test('a plain settings object passes through', async () => {
  fakeServer(() => settingsAnswer({}));
  const client = testClient({ queries: { staleTime: Infinity } });
  client.setQueryData(queryKeys.settings.general(), SETTINGS);
  await mount(client);
  expect(seen).toEqual(SETTINGS);
});
