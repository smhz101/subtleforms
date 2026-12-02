/**
 * The work behind formExtensions.js. Downloaded only when an add-on has
 * registered a listener or an initializer, so other forms never load it.
 */
import { useEffect, useRef } from '@wordpress/element';
import { getFormListeners, getFormInitializers } from '../../shared/extend';
import { allowed } from './sensitiveFields';

/** Quiet time before listeners hear about a change. */
export const CHANGE_DELAY = 1500;
/** Longest an initializer may take before it is ignored. */
export const INIT_TIMEOUT = 4000;

export function callListeners(name, payload) {
  getFormListeners().forEach((listener) => {
    try {
      Promise.resolve(listener[name]?.(payload)).catch(() => {});
    } catch (e) {
      // A broken add-on must not stop the form.
    }
  });
}

function runOne(fn, context) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), INIT_TIMEOUT);
    const done = (value) => {
      clearTimeout(timer);
      resolve(value);
    };
    Promise.resolve()
      .then(() => fn(context))
      .then(done, () => done(null));
  });
}

/**
 * Run every initializer and keep what the first non-null one returned, made
 * safe for this form: answers only for fields that exist and are not
 * sensitive, a step only when it exists, a message as plain text.
 *
 * The result is applied through `apply`: { setValues, setStep, setNotice }.
 */
export function runInitializers(context, schema, stepCount, apply) {
  const runs = getFormInitializers().map((fn) => runOne(fn, context));
  // In registration order, so a later slow initializer is not waited for once an earlier one answered.
  return (async () => {
    for (const run of runs) {
      const first = await run;
      if (first && typeof first === 'object') {
        const n = Number(first.step);
        const values = first.values && typeof first.values === 'object' ? allowed(first.values, schema) : {};
        if (Object.keys(values).length) apply.setValues((prev) => ({ ...prev, ...values }));
        if (Number.isInteger(n) && n >= 0 && n < stepCount) apply.setStep(n);
        if (typeof first.message === 'string' && first.message.trim()) apply.setNotice(first.message.trim());
        return;
      }
    }
  })();
}

/**
 * Renders nothing. Tells listeners the answers or the step changed, 1.5 s after
 * the last change. The first run (the form as drawn, or as an initializer left
 * it) is not a change. Mounted only while an add-on listens and the form is live.
 * Props: formId, instance, schema, values, step, stepCount.
 */
export function FormListeners({ formId, instance, schema, values, step, stepCount }) {
  const started = useRef(false);
  const lastStep = useRef(step);
  const pending = useRef(null);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      return undefined;
    }
    const reason = step !== lastStep.current ? 'step' : 'change';
    lastStep.current = step;
    const send = (why) => {
      pending.current = null;
      callListeners('onChange', { formId, instanceId: instance, values: allowed(values, schema), step, stepCount, reason: why });
    };
    const timer = setTimeout(() => send(reason), CHANGE_DELAY);
    pending.current = () => {
      clearTimeout(timer);
      send('pagehide');
    };
    return () => clearTimeout(timer);
  }, [schema, values, step, stepCount, formId, instance]);
  // Leaving within the quiet time: hand over the last change at once, so an
  // add-on can send it with sendBeacon.
  useEffect(() => {
    const flush = () => pending.current && pending.current();
    const hidden = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  return null;
}

export { allowed };
