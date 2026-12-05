/**
 * #278: add-on Settings tabs share the Save button, save bar and Ctrl/Cmd+S
 * through ui.useSettingsSave, and tab switches ask before dropping changes.
 */
import { createRoot, useState } from '@wordpress/element';
import { act } from 'react';

jest.mock('../SettingsPage.scss', () => ({}));
jest.mock('../../components/AdminShell', () => function AdminShellMock({ children, actions }) {
  return (
    <div>
      <div className='shell-actions'>{actions}</div>
      {children}
    </div>
  );
});
jest.mock('../../components/settings/GeneralSettings', () => () => null);
jest.mock('../../components/settings/FrontendSettings', () => () => null);
jest.mock('../../components/settings/EmailSettings', () => () => null);
jest.mock('../../components/settings/AdvancedSettings', () => () => null);
jest.mock('../../components/settings/ExtensionsSettings', () => () => null);
jest.mock('../../hooks/useSettingsState', () => ({ __esModule: true, default: jest.fn() }));
const mockNotices = { success: jest.fn(), error: jest.fn(), remove: jest.fn() };
jest.mock('../../ui/feedback', () => ({
  ...jest.requireActual('../../ui/feedback'),
  useNotices: () => mockNotices,
}));

import useSettingsState from '../../hooks/useSettingsState';
import '../../../shared/extend';
import useSettingsSave from '../settingsSave';
import Settings from '../SettingsPage';

global.IS_REACT_ACT_ENVIRONMENT = true;

let onSave;
let onDiscard;

function AddonBody() {
  const [dirty, setDirty] = useState(false);
  useSettingsSave({
    hasChanges: dirty,
    onSave: (...a) => onSave(...a),
    onDiscard: () => {
      onDiscard();
      setDirty(false);
    },
  });
  return <button type='button' className='edit' onClick={() => setDirty(true)}>edit</button>;
}

const base = {
  settings: {},
  loading: false,
  saving: false,
  message: null,
  setMessage: () => {},
  fieldErrors: {},
  hasChanges: false,
  updateSetting: () => {},
  saveSettings: () => {},
  loadSettings: () => {},
  resetSettings: () => {},
};

let setActiveTab;
let container;
let root;

function mount(activeTab = 'addon-one', extra = {}) {
  setActiveTab = jest.fn();
  useSettingsState.mockReturnValue({ ...base, activeTab, setActiveTab, ...extra });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<Settings />));
}

const click = (el) => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const $ = (sel) => container.querySelector(sel) || document.querySelector(sel);
const byText = (sel, text) => [...document.querySelectorAll(sel)].find((el) => el.textContent.trim() === text);
const flush = () => act(async () => { await Promise.resolve(); });
const ctrlS = () => act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, cancelable: true })); });

beforeEach(() => {
  jest.clearAllMocks();
  onSave = jest.fn(() => Promise.resolve());
  onDiscard = jest.fn();
  window.SubtleFormsExtend.registerSettingsTab('addon-one', { title: 'Add-on one', description: 'x', component: AddonBody });
  window.SubtleFormsExtend.registerSettingsTab('plain', { title: 'Plain', description: 'x', component: () => <p>plain</p> });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  delete window.__subtleformsExtend.settingsTabs['addon-one'];
  delete window.__subtleformsExtend.settingsTabs.plain;
});

test('the bar and header Save show only when the add-on tab is dirty', () => {
  mount();
  expect($('.sf-savebar')).toBeNull();
  expect($('.shell-actions button').getAttribute('aria-disabled')).toBe('true');
  click($('.edit'));
  expect($('.sf-savebar')).not.toBeNull();
  expect($('.shell-actions button').getAttribute('aria-disabled')).not.toBe('true');
});

test('Save calls onSave, is busy while pending, then shows the success snackbar', async () => {
  let resolve;
  onSave = jest.fn(() => new Promise((r) => { resolve = r; }));
  mount();
  click($('.edit'));
  click(byText('.sf-savebar button', 'Save changes'));
  expect(onSave).toHaveBeenCalledTimes(1);
  expect($('.shell-actions button').textContent).toBe('Saving…');
  expect(byText('.sf-savebar button', 'Save changes').disabled).toBe(true);
  expect(mockNotices.success).not.toHaveBeenCalled();
  resolve();
  await flush();
  expect(mockNotices.success).toHaveBeenCalledWith('Settings saved.');
  expect($('.shell-actions button').textContent).toBe('Save');
});

test('a rejected save shows the error message and keeps the changes', async () => {
  onSave = jest.fn(() => Promise.reject(new Error('Key rejected')));
  mount();
  click($('.edit'));
  click(byText('.sf-savebar button', 'Save changes'));
  await flush();
  expect(mockNotices.error).toHaveBeenCalledWith('Key rejected', expect.any(Object));
  expect(mockNotices.success).not.toHaveBeenCalled();
  expect($('.sf-savebar')).not.toBeNull();
});

test('a rejection without a message uses the fallback text', async () => {
  onSave = jest.fn(() => Promise.reject(new Error('')));
  mount();
  click($('.edit'));
  click(byText('.sf-savebar button', 'Save changes'));
  await flush();
  expect(mockNotices.error).toHaveBeenCalledWith('Settings could not be saved.', expect.any(Object));
});

test('Discard calls onDiscard', () => {
  mount();
  click($('.edit'));
  click(byText('.sf-savebar button', 'Discard'));
  expect(onDiscard).toHaveBeenCalledTimes(1);
  expect($('.sf-savebar')).toBeNull();
});

test('Ctrl+S saves only while dirty', async () => {
  mount();
  ctrlS();
  expect(onSave).not.toHaveBeenCalled();
  click($('.edit'));
  ctrlS();
  await flush();
  expect(onSave).toHaveBeenCalledTimes(1);
});

test('switching tabs with changes asks first; Keep editing stays, Discard discards and switches', () => {
  mount();
  click($('.edit'));
  click(byText('.sf-settings__nav-item', 'Plain'));
  expect(document.body.textContent).toContain('Discard unsaved changes?');
  expect(document.body.textContent).toContain('Your changes on this tab have not been saved.');
  click(byText('.subtleforms-confirm-modal button', 'Keep editing'));
  expect(setActiveTab).not.toHaveBeenCalled();
  expect(document.body.textContent).not.toContain('Discard unsaved changes?');
  click(byText('.sf-settings__nav-item', 'Plain'));
  click(byText('.subtleforms-confirm-modal button', 'Discard'));
  expect(onDiscard).toHaveBeenCalledTimes(1);
  expect(setActiveTab).toHaveBeenCalledWith('plain');
});

test('a hash change to another tab with changes asks and keeps the address on the open tab', () => {
  mount();
  click($('.edit'));
  window.history.replaceState(null, '', '#tab=plain');
  act(() => { window.dispatchEvent(new HashChangeEvent('hashchange')); });
  expect(document.body.textContent).toContain('Discard unsaved changes?');
  expect(setActiveTab).not.toHaveBeenCalled();
  expect(window.location.hash).toBe('#tab=addon-one');
});

test('switching tabs without changes does not ask', () => {
  mount();
  click(byText('.sf-settings__nav-item', 'Plain'));
  expect(setActiveTab).toHaveBeenCalledWith('plain');
  expect(document.body.textContent).not.toContain('Discard unsaved changes?');
});

test('a built-in tab with changes asks and discards through loadSettings', () => {
  const loadSettings = jest.fn();
  mount('general', { hasChanges: true, loadSettings });
  click(byText('.sf-settings__nav-item', 'Display'));
  click(byText('.subtleforms-confirm-modal button', 'Discard'));
  expect(loadSettings).toHaveBeenCalledTimes(1);
  expect(setActiveTab).toHaveBeenCalledWith('frontend');
});

test('a tab that never calls the hook shows no Save', () => {
  mount('plain');
  expect($('.sf-savebar')).toBeNull();
  expect($('.shell-actions button')).toBeNull();
});

test('beforeunload is listened to only while dirty', () => {
  const add = jest.spyOn(window, 'addEventListener');
  const remove = jest.spyOn(window, 'removeEventListener');
  const count = (spy) => spy.mock.calls.filter(([type]) => type === 'beforeunload').length;
  mount();
  expect(count(add)).toBe(0);
  click($('.edit'));
  expect(count(add)).toBe(1);
  click(byText('.sf-savebar button', 'Discard'));
  expect(count(remove)).toBe(1);
  add.mockRestore();
  remove.mockRestore();
});
