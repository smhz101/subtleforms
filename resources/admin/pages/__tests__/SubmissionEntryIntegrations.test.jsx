/**
 * The add-on integration log on the entry screen: Pro's
 * window.SubtleFormsPro.EntryIntegrations is drawn with the entry id when it
 * exists, in the full page and in the embedded reading pane, and nothing
 * happens when the add-on or the member is missing.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';

jest.mock('../SubmissionDetailPage.scss', () => ({}));
jest.mock('../../components/AdminShell', () => {
  const Shell = ({ children }) => <div>{ children }</div>;
  Shell.displayName = 'AdminShellMock';
  return Shell;
});
jest.mock('react-router-dom', () => ({ useNavigate: () => () => {} }));
jest.mock('../../data', () => ({
  useSettings: () => ({ data: { delete_behavior: 'soft' } }),
  apiClient: { get: jest.fn(), put: jest.fn() },
}));

import { apiClient } from '../../data';
import SubmissionDetailPage from '../SubmissionDetailPage';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

async function mount(extra = {}) {
  apiClient.get.mockImplementation((path) => {
    if (path.endsWith('/logs')) return Promise.resolve([]);
    if (path.includes('/adjacent')) return Promise.resolve({ next: null, prev: null });
    return Promise.resolve({
      data: {
        id: 7, form_id: 3, status: 'completed', is_read: 1, starred: 0,
        created_at: '2026-01-01 10:00:00',
        payload: { name: 'Ada' },
        meta: {},
        schema: { fields: [ { key: 'name', type: 'text', label: 'Name' } ] },
      },
    });
  });
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => { root.render(<SubmissionDetailPage submissionId={7} formId={3} onBack={() => {}} {...extra} />); });
  await flush();
  return { container, unmount: () => { act(() => root.unmount()); container.remove(); } };
}

describe('Pro EntryIntegrations on the entry screen', () => {
  beforeEach(() => { apiClient.get.mockReset(); });
  afterEach(() => { delete window.SubtleFormsPro; });

  test.each([['full page', {}], ['embedded reading pane', { embedded: true }]])(
    'draws the component with the entry id (%s)',
    async (_name, extra) => {
      const seen = [];
      window.SubtleFormsPro = {
        EntryIntegrations: (props) => {
          seen.push(props);
          return <p className='test-integrations'>Integrations for { props.submissionId }</p>;
        },
      };
      const { container, unmount } = await mount(extra);
      const nodes = container.querySelectorAll('.test-integrations');
      expect(nodes.length).toBe(1);
      expect(nodes[0].textContent).toBe('Integrations for 7');
      expect(seen[0]).toEqual({ submissionId: 7 });
      unmount();
    }
  );

  test.each([
    ['window.SubtleFormsPro is missing', undefined],
    ['the EntryIntegrations member is missing', {}],
  ])('draws nothing and does not crash when %s', async (_name, value) => {
    if (value) window.SubtleFormsPro = value;
    for (const extra of [{}, { embedded: true }]) {
      const { container, unmount } = await mount(extra);
      expect(container.textContent).toContain('Ada');
      expect(container.textContent).not.toContain('Integrations for');
      unmount();
    }
  });
});
