import { addonViewParams, adminUrlToRoute, historyMode } from './adminHistory';

describe('historyMode', () => {
  it('pushes only when an entry is opened on the same admin page', () => {
    expect(historyMode(null, { page: 'subtleforms-submissions', submission_id: '4' })).toBe('replace');
    expect(historyMode(
      { page: 'subtleforms-submissions', submission_id: '' },
      { page: 'subtleforms-submissions', submission_id: '4' }
    )).toBe('push');
    expect(historyMode(
      { page: 'subtleforms-submissions', submission_id: '4' },
      { page: 'subtleforms-submissions', submission_id: '5' }
    )).toBe('replace');
  });
});

describe('adminUrlToRoute', () => {
  it('keeps the tab and search when going back to the list', () => {
    window.subtleformsAdmin = { submissionsView: { reading_pane: 'right' } };
    const path = adminUrlToRoute('http://example.com/wp-admin/admin.php?page=subtleforms-submissions&tab=unread&search=ada');
    expect(path).toBe('/submissions?tab=unread&search=ada');
  });

  it('keeps the date range and an older unread link', () => {
    window.subtleformsAdmin = { submissionsView: { reading_pane: 'right' } };
    const base = 'http://example.com/wp-admin/admin.php?page=subtleforms-submissions';
    expect(adminUrlToRoute(`${base}&range=7d`)).toBe('/submissions?range=7d');
    expect(adminUrlToRoute(`${base}&unread=1`)).toBe('/submissions?tab=unread');
    expect(adminUrlToRoute(base)).toBe('/submissions');
  });

  it('opens an entry in the pane with a split and on its own page without one', () => {
    const url = 'http://example.com/wp-admin/admin.php?page=subtleforms-submissions&form_id=3&submission_id=9';
    window.subtleformsAdmin = { submissionsView: { reading_pane: 'right' } };
    expect(adminUrlToRoute(url)).toBe('/submissions?form_id=3&submission_id=9');
    window.subtleformsAdmin = { submissionsView: { reading_pane: 'off' } };
    expect(adminUrlToRoute(url)).toBe('/submissions/9?form_id=3');
  });
});

describe('addonViewParams', () => {
  const current = new URLSearchParams('page=subtleforms-submissions&view=donations&donation=4&tab=unread');

  it('keeps the own parameters of an open add-on tab', () => {
    expect(addonViewParams(current, { page: 'subtleforms-submissions', params: { view: 'donations' } })).toEqual([['donation', '4']]);
  });

  it('drops them on another tab or page', () => {
    expect(addonViewParams(current, { page: 'subtleforms-submissions', params: {} })).toEqual([]);
    expect(addonViewParams(current, { page: 'subtleforms-submissions', params: { view: 'unfinished' } })).toEqual([]);
    expect(addonViewParams(current, { page: 'subtleforms-forms', params: {} })).toEqual([]);
  });
});

describe('the first load of an add-on tab', () => {
  it('keeps the tab and its own parameters in the address', () => {
    const util = require('util');
    global.TextEncoder = global.TextEncoder || util.TextEncoder;
    global.TextDecoder = global.TextDecoder || util.TextDecoder;
    const { act } = require('react');
    const { createRoot } = require('@wordpress/element');
    const { MemoryRouter } = require('react-router-dom');
    const useWpAdminSync = require('./useWpAdminSync').default;
    const Sync = () => {
      useWpAdminSync();
      return null;
    };
    const address = '/wp-admin/admin.php?page=subtleforms-submissions&view=donations&donation=4';
    window.history.replaceState(null, '', address);
    global.IS_REACT_ACT_ENVIRONMENT = true;
    const root = createRoot(document.createElement('div'));
    act(() => root.render(<MemoryRouter initialEntries={[adminUrlToRoute(window.location.href)]}><Sync /></MemoryRouter>));
    expect(window.location.pathname + window.location.search).toBe(address);
    act(() => root.unmount());
  });
});

describe('submissions view address', () => {
  it('keeps view=<id> in the admin URL and reads it back', () => {
    const util = require('util');
    global.TextEncoder = global.TextEncoder || util.TextEncoder;
    global.TextDecoder = global.TextDecoder || util.TextDecoder;
    const { routeToAdminQuery } = require('./useWpAdminSync');
    expect(routeToAdminQuery('/submissions', '?view=unfinished')).toEqual({ page: 'subtleforms-submissions', params: { view: 'unfinished' } });
    window.subtleformsAdmin = { submissionsView: { reading_pane: 'right' } };
    expect(adminUrlToRoute('http://example.com/wp-admin/admin.php?page=subtleforms-submissions&view=unfinished')).toBe('/submissions?view=unfinished');
  });
});

describe('routeToAdminQuery for add-on pages', () => {
  it('keeps the menu slug of a page an add-on registered', () => {
    const util = require('util');
    global.TextEncoder = global.TextEncoder || util.TextEncoder;
    global.TextDecoder = global.TextDecoder || util.TextDecoder;
    const { routeToAdminQuery } = require('./useWpAdminSync');
    expect(routeToAdminQuery('/addon/subtleforms-pro-orders').page).toBe('subtleforms-pro-orders');
    expect(routeToAdminQuery('/nowhere').page).toBe('subtleforms');
  });
});
