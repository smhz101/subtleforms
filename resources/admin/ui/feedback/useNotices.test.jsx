import { act } from 'react';
import { createRoot } from '@wordpress/element';
import { createReduxStore, register } from '@wordpress/data';

// WordPress provides the notices store at run time; here a small one that
// records what the hook dispatches.
const calls = [];
register(
  createReduxStore('core/notices', {
    reducer: (state = []) => state,
    selectors: { getNotices: (state) => state },
    actions: {
      createNotice: (...args) => {
        calls.push(['createNotice', ...args]);
        return { type: 'NOOP' };
      },
      removeNotice: (...args) => {
        calls.push(['removeNotice', ...args]);
        return { type: 'NOOP' };
      },
    },
  })
);

import useNotices, { NOTICES_CONTEXT } from './useNotices';

global.IS_REACT_ACT_ENVIRONMENT = true;

function setup() {
  let api;
  const Probe = () => {
    api = useNotices();
    return null;
  };
  const host = document.createElement('div');
  const root = createRoot(host);
  act(() => root.render(<Probe />));
  return api;
}

beforeEach(() => (calls.length = 0));

describe('useNotices', () => {
  test('success is a snackbar in the SubtleForms context', () => {
    setup().success('Saved');
    expect(calls).toEqual([
      ['createNotice', 'success', 'Saved', { context: NOTICES_CONTEXT, isDismissible: true, type: 'snackbar' }],
    ]);
  });

  test('error, warning and info are inline and dismissible', () => {
    const api = setup();
    api.error('Bad');
    api.warning('Careful');
    api.info('FYI');
    expect(calls.map((c) => [c[1], c[3].type, c[3].isDismissible, c[3].context])).toEqual([
      ['error', undefined, true, NOTICES_CONTEXT],
      ['warning', undefined, true, NOTICES_CONTEXT],
      ['info', undefined, true, NOTICES_CONTEXT],
    ]);
  });

  test('an id is passed on so a repeat replaces the notice', () => {
    const api = setup();
    api.error('Bad', { id: 'save' });
    expect(calls[0][3].id).toBe('save');
  });

  test('remove removes from the SubtleForms context', () => {
    setup().remove('save');
    expect(calls).toEqual([['removeNotice', 'save', NOTICES_CONTEXT]]);
  });
});
