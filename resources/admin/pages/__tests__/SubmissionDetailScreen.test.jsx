/**
 * The entry screen (#341): the three answer layouts, blank and unknown
 * answers, Reply, the activity log button and the add-on slots.
 */
import { createRoot, useEffect } from '@wordpress/element';
import { act } from 'react';

jest.mock('../SubmissionDetailPage.scss', () => ({}));
jest.mock('../../components/AdminShell', () => {
  const Shell = ({ children }) => <div>{ children }</div>;
  Shell.displayName = 'AdminShellMock';
  return Shell;
});
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));
jest.mock('../../data', () => ({
  apiClient: { get: jest.fn(), put: jest.fn() },
  useSettings: () => ({ data: { delete_behavior: 'soft' } }),
}));

import { apiClient } from '../../data';
import { registerSlotItem } from '../../../shared/extend';
import SubmissionDetailPage from '../SubmissionDetailPage';

global.IS_REACT_ACT_ENVIRONMENT = true;

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const click = async (el) => {
  await act(async () => { el.click(); });
  await flush();
};
const text = (key, label) => ({ type: 'text', key, label });

let mounted = [];
afterEach(() => {
  mounted.forEach(({ root, host }) => { act(() => root.unmount()); host.remove(); });
  mounted = [];
  document.body.innerHTML = '';
  delete window.SubtleFormsPro;
});

async function mount(entry, logs = [], extra = {}) {
  apiClient.get.mockImplementation((path) => {
    if (path.endsWith('/logs')) return Promise.resolve(logs);
    if (path.includes('/adjacent')) return Promise.resolve({ next: 8, prev: null });
    return Promise.resolve({
      data: { id: 7, form_id: 3, form_title: 'Catering request', status: 'completed', is_read: 1, starred: 0, created_at: '2026-01-01 10:00:00', meta: {}, ...entry },
    });
  });
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => { root.render(<SubmissionDetailPage submissionId={7} formId={3} onBack={() => {}} {...extra} />); });
  await flush();
  mounted.push({ root, host });
  return host;
}

const all = (host, selector) => [...host.querySelectorAll(selector)];
const texts = (host, selector) => all(host, selector).map((n) => n.textContent);
const button = (host, name) =>
  all(host, 'button').find((b) => (b.getAttribute('aria-label') || b.textContent).trim() === name);
// Label of every answer on screen, in order.
const labels = (host) => texts(host, '.sf-answers__label');

const useSlot = () =>
  registerSlotItem('entry.answer.after', 'test-screen', {
    component: ({ fieldKey }) => <i className='test-after'>{ fieldKey }</i>,
  });

describe('standard layout', () => {
  const entry = {
    payload: { short: 'Hi', message: 'We are planning a team lunch', note: 'Short one', stray: 'kept', guests: '' },
    schema: {
      fields: [
        { type: 'textarea', key: 'note', label: 'Note' },
        { type: 'section_break', config: { title: 'The event' } },
        text('short', 'Short'),
        text('guests', 'Guests'),
        { type: 'textarea', key: 'message', label: 'What do you need?' },
      ],
    },
  };

  test('quotes the longest textarea, groups under headings and shows each key once', async () => {
    useSlot();
    const host = await mount(entry);
    expect(host.querySelector('.sf-answers__quote .sf-answers__label').textContent).toBe('What do you need?');
    expect(texts(host, '.sf-answers__heading')).toEqual(['The event', 'Other answers']);
    expect(labels(host)).toEqual(['What do you need?', 'Note', 'Short', 'stray']);
    expect(texts(host, '.sf-answers__value .sf-answers__after .test-after').sort()).toEqual(['message', 'note', 'short', 'stray']);
  });

  test('blank answers are counted and shown on request', async () => {
    const host = await mount(entry);
    expect(host.querySelector('.sf-detail__blank').textContent).toContain('1 question was left blank.');
    await click(button(host, 'Show them'));
    expect(labels(host)).toContain('Guests');
    expect(labels(host)).toHaveLength(5);
    expect(host.textContent).toContain('No answer');
    await click(button(host, 'Hide them'));
    expect(labels(host)).not.toContain('Guests');
  });

  test('a rating shows stars and the score, a value outside the range stays plain', async () => {
    const host = await mount({
      payload: { stars: '4', odd: '9' },
      schema: { fields: [ { type: 'rating', key: 'stars', label: 'Stars', config: { max: 5 } }, { type: 'rating', key: 'odd', label: 'Odd' } ] },
    });
    expect(texts(host, '.sf-answers__rating')).toEqual(['4 of 5']);
    expect(all(host, '.sf-answers__rating .is-on')).toHaveLength(4);
    expect(all(host, '.sf-answers__value')[1].querySelector('.sf-answers__text').textContent).toBe('9');
  });

  test('Show field keys in the More menu shows the keys and the raw data', async () => {
    const host = await mount(entry);
    await click(button(host, 'More actions'));
    await click([...document.querySelectorAll('[role="menuitemcheckbox"]')].find((b) => b.textContent === 'Show field keys'));
    expect(texts(host, '.sf-answers__key')).toContain('short');
    expect(host.querySelector('.sf-detail__raw pre').textContent).toContain('"stray": "kept"');
  });
});

describe('multi-step layout', () => {
  test('numbers each step, says when one has no answers and keeps unknown keys', async () => {
    useSlot();
    const host = await mount({
      payload: { company: 'Studio', extra: 'kept', access: '' },
      schema: {
        fields: [
          { type: 'step', title: 'About you', children: [ text('company', 'Company') ] },
          { type: 'step', title: 'Access needs', children: [ text('access', 'Access') ] },
        ],
      },
    });
    const steps = all(host, '.sf-answers__step');
    expect(steps).toHaveLength(2);
    expect(steps[0].textContent).toContain('Step 1 of 2');
    expect(steps[0].textContent).toContain('Studio');
    expect(steps[1].textContent).toContain('Nothing was answered in this step.');
    expect(labels(host)).toEqual(['Company', 'extra']);
    expect(texts(host, '.sf-answers__heading')).toContain('Other answers');
    expect(texts(host, '.test-after')).toEqual(['company', 'extra']);
  });
});

test.each(['fields', 'children'])('answers in columns stored as { %s } stay in their step', async (list) => {
  const host = await mount({
    payload: { city: 'Lahore' },
    schema: { fields: [ { type: 'step', title: 'Address', children: [ { type: 'columns', columns: [ { [list]: [ text('city', 'City') ] } ] } ] } ] },
  });
  expect(host.querySelector('.sf-answers__step').textContent).toContain('Lahore');
  expect(labels(host)).toEqual(['City']);
  expect(host.textContent).not.toContain('Nothing was answered in this step.');
  expect(texts(host, '.sf-answers__heading')).not.toContain('Other answers');
});

describe('conversational layout', () => {
  test('numbers the questions and counts the answered ones', async () => {
    useSlot();
    const host = await mount({
      payload: { b: 'Friendly team', a: 'Yes', gone: 'kept', c: '' },
      schema: { metadata: { type: 'conversational' }, fields: [ text('a', 'Visit?'), text('b', 'Liked?'), text('c', 'More?') ] },
    });
    expect(host.textContent).toContain('Questions and answers');
    expect(host.textContent).toContain('3 answered');
    expect(texts(host, '.sf-answers__number')).toEqual(['1', '2', '3']);
    expect(labels(host)).toEqual(['1Visit?', '2Liked?', '3gone']);
    expect(texts(host, '.test-after')).toEqual(['a', 'b', 'gone']);
  });
});

describe('header', () => {
  test('Reply writes to the email answer with the form title as subject', async () => {
    const host = await mount({ payload: { contact: 'sofia@example.com' }, schema: { fields: [ { type: 'email', key: 'contact', label: 'Email' } ] } });
    const reply = all(host, 'a').find((a) => a.textContent === 'Reply');
    expect(reply.getAttribute('href')).toBe('mailto:sofia@example.com?subject=Re%3A%20Catering%20request');
  });

  test('there is no Reply without an email address', async () => {
    const host = await mount({ payload: { email_consent: 'yes', name: 'Ada' } });
    expect(all(host, 'a').find((a) => a.textContent === 'Reply')).toBeUndefined();
    expect(button(host, 'Star').getAttribute('aria-pressed')).toBe('false');
    expect(button(host, 'Newer submission').getAttribute('aria-disabled')).toBe('true');
  });
});

describe('activity log', () => {
  const logs = [
    { level: 'error', created_at: '2026-01-01 10:00:00', context: { step_id: 'w', action_type: 'webhook', status: 'failed', error: 'No answer from the address', data: {} } },
  ];

  test('the list says what failed, and the button opens and closes the log with focus', async () => {
    let mounts = 0;
    const Integrations = () => {
      useEffect(() => { mounts += 1; }, []);
      return <p className='test-integrations' />;
    };
    window.SubtleFormsPro = { EntryIntegrations: Integrations };
    const host = await mount({ payload: { name: 'Ada' } }, logs);
    const summary = host.querySelector('.sf-activity-summary');
    expect(summary.textContent).toContain('Call Webhook failed');
    expect(summary.textContent).toContain('No answer from the address');
    expect(host.querySelector('#sf-entry-activity')).toBeNull();

    const open = button(host, 'Open the log');
    expect(open.getAttribute('aria-expanded')).toBe('false');
    await click(open);
    expect(host.querySelector('.sf-detail__main').firstElementChild.id).toBe('sf-entry-activity');
    expect(document.activeElement.textContent).toBe('Activity');
    expect(host.querySelector('.sf-pipe-step--failed')).not.toBeNull();

    const close = button(host, 'Close the log');
    expect(close.getAttribute('aria-expanded')).toBe('true');
    await click(close);
    expect(host.querySelector('#sf-entry-activity')).toBeNull();
    expect(document.activeElement).toBe(button(host, 'Open the log'));
    expect(mounts).toBe(1);
  });
});

test('a step of an add-on shows the line the add-on wrote, or a readable name', async () => {
  const step = (action_type, status, data) => ({ level: 'info', created_at: '2026-01-01 10:00:00', context: { step_id: action_type, action_type, status, data } });
  const host = await mount({ payload: { name: 'Ada' } }, [
    step('google_sheets', 'succeeded', { summary: 'Google Sheets: row added' }),
    step('my_crm', 'skipped', {}),
  ]);
  const text = host.querySelector('.sf-activity-summary').textContent;
  expect(text).toContain('Google Sheets: row added');
  expect(text).toContain('My crm skipped');
  expect(text).not.toContain('google_sheets');
});

describe('reading pane', () => {
  const pane = (onBrowse = {}) => ({
    embedded: true,
    onBrowse: { hasPrev: false, hasNext: true, position: 3, total: 27, onPrev: jest.fn(), onNext: jest.fn(), ...onBrowse },
  });
  const row = (action_type, status, id = action_type) => ({ level: 'info', created_at: '2026-01-01 10:00:00', context: { step_id: id, action_type, status, data: {} } });

  test('the bar browses, says the place in the list, opens the full page and closes', async () => {
    const onBack = jest.fn();
    const props = pane();
    const host = await mount({ payload: { name: 'Ada', email: 'ada@example.com' } }, [], { ...props, onBack });
    expect(host.querySelector('.sf-entry-bar__position').textContent).toBe('3 of 27');
    expect(button(host, 'Newer submission').getAttribute('aria-disabled')).toBe('true');
    await click(button(host, 'Older submission'));
    expect(props.onBrowse.onNext).toHaveBeenCalledTimes(1);
    await click(button(host, 'Open full page'));
    expect(mockNavigate).toHaveBeenCalledWith('/submissions/7?form_id=3');
    await click(button(host, 'Close'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(host.querySelector('.sf-entry-header h2').textContent).toBe('Ada');
    expect(host.querySelector('h1')).toBeNull();
    expect(all(host, 'a').find((a) => a.textContent === 'Reply')).toBeDefined();
  });

  test('an entry that is not in the list has no place', async () => {
    const host = await mount({ payload: { name: 'Ada' } }, [], pane({ position: 0 }));
    expect(host.querySelector('.sf-entry-bar__position')).toBeNull();
  });

  test('the bar and its focus stay while the next entry loads', async () => {
    const props = pane();
    const host = await mount({ payload: { name: 'Ada' } }, [], props);
    const next = button(host, 'Older submission');
    next.focus();
    apiClient.get.mockImplementation(() => new Promise(() => {}));
    await act(async () => { mounted[0].root.render(<SubmissionDetailPage submissionId={8} formId={3} onBack={() => {}} {...props} />); });
    expect(host.textContent).toContain('Loading submission');
    expect(host.textContent).not.toContain('Ada');
    expect(document.activeElement).toBe(next);
  });

  test('the strip names each step and opens the log', async () => {
    const host = await mount({ payload: { name: 'Ada' } }, [
      row('save', 'succeeded'), row('email', 'succeeded'), row('email', 'async_completed'), row('email', 'succeeded', 'second'), row('webhook', 'failed'),
    ], pane());
    expect(texts(host, '.sf-activity-strip__step')).toEqual(['Saved', 'Email sent', 'Email queued', 'Webhook failed']);
    expect(host.querySelector('.sf-activity-strip .sf-pill')).toBeNull();
    await click(button(host, 'Open the log'));
    expect(document.activeElement.textContent).toBe('Activity');
    await click(button(host, 'Close the log'));
    expect(document.activeElement).toBe(button(host, 'Open the log'));
  });

  test.each([
    ['a delivery that failed and then succeeded', ['succeeded', 'async_failed', 'async_completed'], 'Email sent'],
    ['a delivery that failed on its last try', ['succeeded', 'async_failed', 'async_failed'], 'Email failed'],
    ['a resend that waits in the queue', ['started', 'succeeded', 'async_completed', 'started', 'succeeded'], 'Email queued'],
    ['a resend that was delivered', ['succeeded', 'async_failed', 'succeeded', 'async_completed'], 'Email sent'],
    ['a resend that has only started', ['succeeded', 'async_completed', 'started'], 'Email queued'],
  ])('the strip shows the latest result: %s', async (_name, statuses, expected) => {
    const host = await mount({ payload: { name: 'Ada' } }, statuses.map((status) => row('email', status)), pane());
    expect(texts(host, '.sf-activity-strip__step')).toEqual([expected]);
  });

  test('the strip shows the status of an entry that is not completed', async () => {
    const host = await mount({ payload: { name: 'Ada' }, status: 'spam' }, [], pane());
    expect(host.querySelector('.sf-activity-strip .sf-pill')).not.toBeNull();
    expect(button(host, 'Not spam')).toBeDefined();
  });

  test('notes and technical details are folded, with the number of notes', async () => {
    const host = await mount({ payload: { name: 'Ada' }, ip_address: '192.0.2.1', meta: { notes: [ { id: 1, text: 'Called back', created_at: '2026-01-01 10:00:00' } ] } }, [], pane());
    const folds = all(host, '.sf-entry-fold');
    expect(folds.map((f) => f.open)).toEqual([false, false]);
    expect(folds[0].querySelector('summary').textContent).toContain('1');
    expect(folds[0].textContent).toContain('Called back');
    expect(folds[1].textContent).toContain('192.0.2.1');
  });
});

test('the add-on action and panel slots get the submission and meta', async () => {
  const seen = {};
  registerSlotItem('submission.actions', 'test-action', { component: (p) => { seen.actions = p; return <b className='test-action' />; } });
  registerSlotItem('submission.panels', 'test-panel', { component: (p) => { seen.panels = p; return <b className='test-panel' />; } });
  const host = await mount({ payload: { name: 'Ada' }, meta: { locale: 'en_US' } });
  expect(host.querySelector('.sf-entry-header__actions .test-action')).not.toBeNull();
  expect(host.querySelector('.sf-detail__side .test-panel')).not.toBeNull();
  expect(seen.actions.submission.id).toBe(7);
  expect(seen.panels.submission.id).toBe(7);
  expect(seen.panels.meta).toEqual({ locale: 'en_US' });
  expect(seen.panels.hasMainSlot).toBe(true);
});

test('the main slot draws below the answers with the submission and meta', async () => {
  const seen = {};
  registerSlotItem('submission.main', 'test-main', { component: (p) => { seen.main = p; return <section className='test-main' />; } });
  const host = await mount({ payload: { name: 'Ada' }, meta: { locale: 'en_US' } });
  const section = host.querySelector('.sf-detail__main > .test-main');
  expect(section).not.toBeNull();
  expect(section.previousElementSibling.textContent).toContain('Ada');
  expect(seen.main.submission.id).toBe(7);
  expect(seen.main.meta).toEqual({ locale: 'en_US' });
});
