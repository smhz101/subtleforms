/**
 * What add-ons can hook into on a published form (2.14.0): listeners that see
 * the answers and the step, and initializers that prefill the form before it
 * is first drawn. With nothing registered every function here does nothing:
 * no timer, no request.
 */
import { useEffect, useRef } from '@wordpress/element';
import { getFormListeners, getFormInitializers } from '../../shared/extend';
import { allowed } from './sensitiveFields';

/** Quiet time before listeners hear about a change. */
export const CHANGE_DELAY = 1500;
/** Longest an initializer may take before it is ignored. */
export const INIT_TIMEOUT = 4000;

function callListeners(name, payload) {
  getFormListeners().forEach((listener) => {
    try {
      Promise.resolve(listener[name]?.(payload)).catch(() => {});
    } catch (e) {
      // A broken add-on must not stop the form.
    }
  });
}

/**
 * Tell listeners the answers or the step changed, 1.5 s after the last change.
 * The first run (the empty form, or the form as an initializer left it) is not
 * a change. Props: enabled, formId, instance, schema, values, step, stepCount.
 */
export function useFormListeners({ enabled, formId, instance, schema, values, step, stepCount }) {
  const started = useRef(false);
  useEffect(() => {
    if (!enabled || !schema) return undefined;
    if (!started.current) {
      started.current = true;
      return undefined;
    }
    if (!getFormListeners().length) return undefined;
    const timer = setTimeout(() => {
      callListeners('onChange', { formId, instanceId: instance, values: allowed(values, schema), step, stepCount });
    }, CHANGE_DELAY);
    return () => clearTimeout(timer);
  }, [enabled, schema, values, step, stepCount, formId, instance]);
}

/** Tell listeners the form was sent. */
export function notifySubmitted(formId, instance, entryId) {
  callListeners('onSubmitted', { formId, instanceId: instance, entryId: entryId || '' });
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

/** Whether any add-on wants to prefill forms. */
export const hasInitializers = () => getFormInitializers().length > 0;

/**
 * Run every initializer and keep what the first non-null one returned, made
 * safe for this form: answers only for fields that exist and are not
 * sensitive, a step only when it exists, a message as plain text.
 *
 * @return {Promise<{values: Object, step: number|null, message: string}|null>}
 */
export function runInitializers(context, schema, stepCount) {
  const fns = getFormInitializers();
  if (!fns.length) return Promise.resolve(null);
  const runs = fns.map((fn) => runOne(fn, context));
  // In registration order, so a later slow initializer is not waited for once an earlier one answered.
  return (async () => {
    for (const run of runs) {
      const first = await run;
      if (first && typeof first === 'object') {
        const n = Number(first.step);
        return {
          values: first.values && typeof first.values === 'object' ? allowed(first.values, schema) : {},
          step: Number.isInteger(n) && n >= 0 && n < stepCount ? n : null,
          message: typeof first.message === 'string' ? first.message.trim() : '',
        };
      }
    }
    return null;
  })();
}
