/**
 * Add-on extension points on the published form (2.14.0): listeners,
 * initializers and the form.actions slot.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { sentValues } from './ConfirmationAfter';
import FormRenderer from './FormRenderer';
import ConversationalFormRenderer from './ConversationalFormRenderer';
import {
  registerFormListener,
  registerFormInitializer,
  registerSlotItem,
} from '../../shared/extend';

global.IS_REACT_ACT_ENVIRONMENT = true;

const reply = (status, body) => ({ status, ok: status < 400, json: async () => body, clone() { return this; } });

const schema = {
  metadata: { type: 'multi-step' },
  fields: [
    {
      id: 's1',
      type: 'step',
      config: { label: 'One' },
      children: [
        { id: 'a', key: 'first', type: 'text', label: 'First' },
        { id: 'p', key: 'secret', type: 'password', label: 'Secret' },
      ],
    },
    { id: 's2', type: 'step', config: { label: 'Two' }, children: [{ id: 'b', key: 'second', type: 'text', label: 'Second' }] },
  ],
};

const advance = (ms) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const click = (el) => act(async () => { el.click(); });
const input = (c, key) => c.querySelector(`#subtleforms-field-${key}`);
async function type(el, value) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const roots = [];
async function mount(Component = FormRenderer, props = {}) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<Component formId={61} preloadedSpamToken="t1.1700000000.61.ticket" {...props} />);
  });
  await advance(50);
  roots.push(root);
  return { container, root };
}
const mountForm = () => mount(FormRenderer, { preloadedSchema: schema });

describe('form extension points (2.14.0)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    window.sessionStorage.clear();
    global.fetch = jest.fn(async (url) =>
      String(url).includes('/submit')
        ? reply(200, { data: { success: true, submission_id: 9 } })
        : reply(200, { data: { spam_token: 't1.1700000000.61.x' } })
    );
  });
  afterEach(async () => {
    await act(async () => roots.splice(0).forEach((r) => r.unmount()));
    document.body.innerHTML = '';
    const store = window.__subtleformsExtend;
    store.formListeners = {};
    store.formInitializers = {};
    delete store.slots['form.actions'];
    delete store.slots['form.actions.after'];
    delete store.slots['form.confirmation.after'];
    jest.useRealTimers();
  });

  it('gives a listener stripped values, debounced, and again on a step change', async () => {
    const onChange = jest.fn();
    registerFormListener('t', { onChange });
    const { container } = await mountForm();
    expect(onChange).not.toHaveBeenCalled();
    await type(input(container, 'first'), 'Ann');
    await type(input(container, 'secret'), 'hunter2');
    await advance(1400);
    expect(onChange).not.toHaveBeenCalled();
    await advance(200);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ formId: 61, instanceId: 1, values: { first: 'Ann' }, step: 0, stepCount: 2, reason: 'change' });
    await click(container.querySelector('.subtleforms-button-next'));
    await advance(1500);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[1][0]).toMatchObject({ step: 1, values: { first: 'Ann' }, reason: 'step' });
  });

  it('hands over a pending change at once when the visitor leaves', async () => {
    const onChange = jest.fn();
    registerFormListener('t', { onChange });
    const { container } = await mountForm();
    await type(input(container, 'first'), 'Ann');
    await type(input(container, 'secret'), 'hunter2');
    await advance(300);
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => { window.dispatchEvent(new Event('pagehide')); });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ values: { first: 'Ann' }, reason: 'pagehide' }));
    await advance(2000);
    expect(onChange).toHaveBeenCalledTimes(1);
    await act(async () => { window.dispatchEvent(new Event('pagehide')); });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('tells a listener the entry id after a send, and sends no change after it', async () => {
    const onChange = jest.fn();
    const onSubmitted = jest.fn();
    registerFormListener('t', { onChange, onSubmitted });
    const { container } = await mountForm();
    await type(input(container, 'first'), 'Ann');
    await click(container.querySelector('.subtleforms-button-next'));
    await type(input(container, 'second'), 'Par');
    await advance(1500);
    onChange.mockClear();
    await advance(500);
    await click(container.querySelector('button[type="submit"]'));
    await click(container.querySelector('button[type="submit"]'));
    await advance(10000);
    expect(onSubmitted).toHaveBeenCalledWith({ formId: 61, instanceId: 1, entryId: 9 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('runs listeners for the conversational layout', async () => {
    const onChange = jest.fn();
    registerFormListener('t', { onChange });
    const conv = { metadata: { type: 'conversational' }, fields: [{ id: 'a', key: 'first', type: 'text', label: 'First' }] };
    const { container } = await mount(ConversationalFormRenderer, { schema: conv, spamToken: 't1.1700000000.61.ticket' });
    await type(input(container, 'first'), 'Ann');
    await advance(1500);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ formId: 61, values: { first: 'Ann' }, step: 0, stepCount: 1 }));
  });

  it('a throwing listener does not break the form', async () => {
    registerFormListener('t', { onChange: () => { throw new Error('x'); } });
    const { container } = await mountForm();
    await type(input(container, 'first'), 'Ann');
    await advance(1500);
    expect(input(container, 'first').value).toBe('Ann');
  });

  it('an initializer prefills known, safe fields, moves to the step and shows the message', async () => {
    const init = jest.fn(async () => ({ values: { first: 'Pre', second: 'Two', secret: 'x', ghost: 'y' }, step: 1, message: 'Welcome back' }));
    registerFormInitializer('t', init);
    const { container } = await mountForm();
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ formId: 61, instanceId: 1, url: window.location.href }));
    const notice = container.querySelector('.subtleforms-notice');
    expect(notice.textContent).toBe('Welcome back');
    expect(notice.getAttribute('role')).toBe('status');
    expect(input(container, 'second').value).toBe('Two');
    await click(container.querySelector('.subtleforms-button-prev'));
    expect(input(container, 'first').value).toBe('Pre');
    expect(input(container, 'secret').value).toBe('');
  });

  it('runs initializers once per copy of a form, with the copy number', async () => {
    const init = jest.fn(async () => null);
    registerFormInitializer('t', init);
    await mountForm();
    await mountForm();
    expect(init.mock.calls.map(([c]) => c.instanceId)).toEqual([1, 2]);
  });

  it('draws nothing until the initializers are done', async () => {
    let finish;
    registerFormInitializer('t', () => new Promise((r) => { finish = r; }));
    const { container } = await mountForm();
    expect(container.querySelector('form')).toBeNull();
    await act(async () => finish({ values: { first: 'Late' } }));
    expect(input(container, 'first').value).toBe('Late');
  });

  it('ignores an initializer that is too slow', async () => {
    registerFormInitializer('t', () => new Promise(() => {}));
    const { container } = await mountForm();
    expect(container.querySelector('form')).toBeNull();
    await advance(4000);
    expect(container.querySelector('form')).not.toBeNull();
    expect(container.querySelector('.subtleforms-notice')).toBeNull();
  });

  it('ignores a failing initializer, an invalid step and uses the first non-null result', async () => {
    registerFormInitializer('a', async () => { throw new Error('x'); });
    registerFormInitializer('b', async () => null);
    registerFormInitializer('c', async () => ({ values: { first: 'C' }, step: 7 }));
    registerFormInitializer('d', async () => ({ values: { first: 'D' } }));
    const { container } = await mountForm();
    expect(input(container, 'first').value).toBe('C');
  });

  it('does not wait for a later initializer once an earlier one answered', async () => {
    registerFormInitializer('a', async () => ({ values: { first: 'A' } }));
    registerFormInitializer('b', () => new Promise(() => {}));
    const { container } = await mountForm();
    expect(input(container, 'first').value).toBe('A');
  });

  it('shows the load error, not a blank form, when the schema fails with an initializer registered', async () => {
    registerFormInitializer('t', async () => null);
    global.fetch = jest.fn(async () => reply(500, {}));
    const { container } = await mount(FormRenderer, {});
    await advance(100);
    expect(container.querySelector('.subtleforms-error').textContent).toBe('Failed to load form.');
  });

  it('draws form.actions items before Next and Submit with their props', async () => {
    const seen = [];
    registerSlotItem('form.actions', 't', {
      component: (props) => {
        seen.push(props);
        return <span className='probe'>{props.step + 1}/{props.stepCount}</span>;
      },
    });
    const { container } = await mountForm();
    const buttons = container.querySelector('.subtleforms-buttons');
    expect(buttons.querySelector('.probe + .subtleforms-button-next').previousElementSibling.textContent).toBe('1/2');
    const props = seen[0];
    expect(props).toMatchObject({ formId: 61, instanceId: 1, step: 0, stepCount: 2 });
    await type(input(container, 'first'), 'Ann');
    await type(input(container, 'secret'), 'nope');
    expect(seen[seen.length - 1].getValues()).toEqual({ first: 'Ann' });
    await act(async () => seen[seen.length - 1].setNotice('Saved'));
    expect(container.querySelector('.subtleforms-notice').textContent).toBe('Saved');
    await click(container.querySelector('.subtleforms-button-next'));
    expect(buttons.querySelector('.probe + button[type="submit"]').previousElementSibling.textContent).toBe('2/2');
  });

  it('a crashing form.actions item does not break the form', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    registerSlotItem('form.actions', 'bad', { component: () => { throw new Error('boom'); } });
    const { container } = await mountForm();
    expect(container.querySelector('.subtleforms-button-next')).not.toBeNull();
    await type(input(container, 'first'), 'Ann');
    expect(input(container, 'first').value).toBe('Ann');
    spy.mockRestore();
  });

  it('draws form.actions.after below the buttons row, outside it, with theme classes', async () => {
    const seen = [];
    registerSlotItem('form.actions.after', 't', {
      component: (props) => {
        seen.push(props);
        return <p className='probe-after'>panel</p>;
      },
    });
    registerSlotItem('form.actions', 'b', { component: (props) => <b className='probe-btn' data-c={props.buttonClass} /> });
    const { container } = await mountForm();
    const row = container.querySelector('.subtleforms-buttons');
    const after = container.querySelector('.subtleforms-actions-after');
    expect(row.querySelector('.probe-after')).toBeNull();
    expect(after.querySelector('.probe-after')).not.toBeNull();
    expect(row.nextElementSibling).toBe(after);
    expect(seen[0]).toMatchObject({ formId: 61, instanceId: 1, step: 0, stepCount: 2, inputClass: 'subtleforms-input' });
    expect(seen[0].buttonClass).toContain('subtleforms-button-prev');
    expect(seen[0].primaryButtonClass).toContain('subtleforms-button-submit');
    expect(typeof seen[0].getValues).toBe('function');
    expect(typeof seen[0].setNotice).toBe('function');
    expect(row.querySelector('.probe-btn').dataset.c).toContain('subtleforms-button-prev');
  });

  it('draws no after block when nothing is registered', async () => {
    const { container } = await mountForm();
    expect(container.querySelector('.subtleforms-actions-after')).toBeNull();
  });

  it('a crashing form.actions.after item does not break the form', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    registerSlotItem('form.actions.after', 'bad', { component: () => { throw new Error('boom'); } });
    const { container } = await mountForm();
    expect(container.querySelector('.subtleforms-button-next')).not.toBeNull();
    await type(input(container, 'first'), 'Ann');
    expect(input(container, 'first').value).toBe('Ann');
    spy.mockRestore();
  });
  describe('form.confirmation.after (2.15.0)', () => {
    const submit = async (container) => {
      await type(input(container, 'first'), 'Ann');
      await type(input(container, 'secret'), 'hunter2');
      await click(container.querySelector('.subtleforms-button-next'));
      await type(input(container, 'second'), 'Bo');
      await advance(2000);
      await click(container.querySelector('button[type="submit"]'));
      await click(container.querySelector('button[type="submit"]'));
      await advance(10000);
    };

    it('draws under the message after submit with stripped values', async () => {
      const seen = [];
      registerSlotItem('form.confirmation.after', 't', {
        component: (props) => { seen.push(props); return <p className='probe-conf'>poll</p>; },
      });
      const { container } = await mountForm();
      expect(container.querySelector('.probe-conf')).toBeNull();
      await submit(container);
      const msg = container.querySelector('.subtleforms-success-message');
      expect(msg.nextElementSibling.querySelector('.probe-conf')).not.toBeNull();
      expect(seen[0]).toEqual({ formId: 61, instanceId: 1, entryId: 9, values: { first: 'Ann', second: 'Bo' } });
    });

    it('keeps out answers that were not sent', () => {
      expect(sentValues({ a: 1, b: 2, c: { x: 1 } }, { a: 1, 'c.x': 1 })).toEqual({ a: 1, c: { x: 1 } });
    });

    it('walks containers and repeater rows, dropping what was not sent', () => {
      const values = { g: { a: 1, b: 2 }, rows: [{ x: 1, y: 2 }, { x: 3, y: 4 }] };
      const payload = { 'g.a': 1, rows: [{ x: 1 }, { x: 3 }] };
      expect(sentValues(values, payload)).toEqual({ g: { a: 1 }, rows: [{ x: 1 }, { x: 3 }] });
    });

    it('draws on the conversational end screen', async () => {
      const seen = [];
      registerSlotItem('form.confirmation.after', 't', { component: (props) => { seen.push(props); return <p className='probe-conf'>poll</p>; } });
      const conv = { metadata: { type: 'conversational' }, fields: [{ id: 'a', key: 'first', type: 'text', label: 'First' }] };
      const { container } = await mount(ConversationalFormRenderer, { schema: conv, spamToken: 't1.1700000000.61.ticket' });
      await type(input(container, 'first'), 'Ann');
      await advance(2000);
      await click(container.querySelector('.subtleforms-button-next'));
      await advance(2000);
      await click(container.querySelector('.subtleforms-button-next'));
      await advance(10000);
      expect(container.querySelector('.subtleforms-conversational-success .probe-conf')).not.toBeNull();
      expect(seen[0]).toEqual({ formId: 61, instanceId: 1, entryId: 9, values: { first: 'Ann' } });
    });

    it('draws nothing when nothing is registered', async () => {
      const { container } = await mountForm();
      await submit(container);
      expect(container.querySelector('.subtleforms-success')).not.toBeNull();
      expect(container.querySelector('.subtleforms-confirmation-after')).toBeNull();
    });

    it('is not drawn for a redirect confirmation', async () => {
      global.fetch = jest.fn(async (url) =>
        String(url).includes('/submit')
          ? reply(200, { data: { success: true, submission_id: 9, confirmation: { type: 'redirect', redirectUrl: 'https://example.test/' } } })
          : reply(200, { data: { spam_token: 't1.1700000000.61.x' } })
      );
      registerSlotItem('form.confirmation.after', 't', { component: () => <p className='probe-conf'>poll</p> });
      const { container } = await mountForm();
      await submit(container);
      expect(container.querySelector('.probe-conf')).toBeNull();
    });

    it('a crashing item does not remove the message', async () => {
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
      registerSlotItem('form.confirmation.after', 'bad', { component: () => { throw new Error('boom'); } });
      registerSlotItem('form.confirmation.after', 'ok', { component: () => <p className='probe-conf'>ok</p> });
      const { container } = await mountForm();
      await submit(container);
      expect(container.querySelector('.subtleforms-success-message')).not.toBeNull();
      expect(container.querySelector('.probe-conf')).not.toBeNull();
      spy.mockRestore();
    });
  });
});
