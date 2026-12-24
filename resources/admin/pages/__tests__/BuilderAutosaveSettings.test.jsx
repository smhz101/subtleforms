/**
 * The builder follows the saved autosave settings (#343). The settings come
 * through the real settings query, with only the network faked, so a reader of
 * the wrong response shape sees autosave always on and the default interval.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { testClient } from '../../../../tests/js/queryWrapper';
import { fakeServer, settingsAnswer } from '../../../../tests/js/fakeServer';

const mockAutosave = jest.fn(() => ({ forceAutosave: jest.fn() }));

jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn(), useParams: () => ({ formId: '7' }) }));
jest.mock('../BuilderPage.scss', () => ({}));
jest.mock('../../hooks/useDraftAutosave', () => ({ __esModule: true, default: (...args) => mockAutosave(...args), useDraftAutosave: (...args) => mockAutosave(...args) }));
jest.mock('../../hooks/builder/useBuilderBoot', () => ({
  __esModule: true,
  default: () => ({
    fieldGroups: [], fieldDefinitions: [], loadingFields: false, fieldsError: null, retryFields: jest.fn(),
    isHydrating: false, showTour: false, setShowTour: jest.fn(), tourCompleted: true, setTourCompleted: jest.fn(),
    settings: {}, loadForm: jest.fn(),
  }),
}));
jest.mock('../../hooks/builder/useBuilderNotices', () => ({
  __esModule: true,
  default: () => ({
    createSuccessNotice: jest.fn(), createErrorNotice: jest.fn(), createWarningNotice: jest.fn(), removeNotice: jest.fn(),
    SUCCESS_NOTICE_ID: 's', ERROR_NOTICE_ID: 'e',
  }),
}));
jest.mock('../../hooks/useBuilderOrchestrator', () => ({
  __esModule: true,
  default: () => ({ lastManualSaveRef: { current: null }, autoSaveTimeoutRef: { current: null } }),
}));
jest.mock('../../hooks/builder/useBuilderValidation', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('../../hooks/builder/useBuilderKeyboardShortcuts', () => ({ __esModule: true, default: () => {} }));
jest.mock('../../hooks/usePhoneLayout', () => ({ __esModule: true, default: () => false }));
jest.mock('../../components/AdminShell', () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock('../../components/CreateFormWizard', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/builder/layout/SmallScreenNotice', () => ({ __esModule: true, default: () => null, useSmallScreenChoice: () => [false, jest.fn()] }));
jest.mock('../../components/builder/layout/BuilderHeaderBar', () => ({ BuilderTitle: () => null, BuilderActions: () => null }));
jest.mock('../../components/builder/layout/BuilderViewSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/builder/layout/BuilderCanvasArea', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/builder/layout/BuilderModalsController', () => ({ __esModule: true, default: () => null }));

import FormBuilderPage from '../BuilderPage';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
let host;
let root;

async function mount(settings) {
  fakeServer((method, path) => (path.startsWith('/subtleforms/v1/settings') ? settingsAnswer(settings) : {}));
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(<QueryClientProvider client={testClient()}><FormBuilderPage /></QueryClientProvider>));
  await flush();
  await flush();
}
const lastOptions = () => mockAutosave.mock.calls[mockAutosave.mock.calls.length - 1][0];

beforeEach(() => mockAutosave.mockClear());
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('builder autosave settings (#343)', () => {
  test('autosave off switches the autosave off and keeps the saved interval', async () => {
    await mount({ autosave_enabled: false, autosave_interval: 90 });
    expect(lastOptions().enabled).toBe(false);
    expect(lastOptions().intervalSeconds).toBe(90);
  });

  test('autosave on leaves it on and uses the saved interval', async () => {
    await mount({ autosave_enabled: true, autosave_interval: 45 });
    expect(lastOptions().enabled).toBe(true);
    expect(lastOptions().intervalSeconds).toBe(45);
  });
});
