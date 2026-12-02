/**
 * What add-ons can hook into on a published form (2.14.0): listeners that see
 * the answers and the step, and initializers that prefill the form before it
 * is first drawn. With nothing registered every function here does nothing:
 * no timer, no request, no extra download. The work is in formExtensionsRun.js.
 */
import { createElement } from '@wordpress/element';
import { getFormListeners, getFormInitializers } from '../../shared/extend';
import { lazyField, loadGroup } from '../components/fields/lazyFields';

const Listeners = lazyField('extensions', 'FormListeners', () => null);

/** The element to render anywhere in the form, or null when nobody listens. Props: enabled, formId, instance, schema, values, step, stepCount. */
export const formListeners = (props) => (props.enabled && getFormListeners().length ? createElement(Listeners, props) : null);

/** Tell listeners the form was sent. */
export function notifySubmitted(formId, instance, entryId) {
  if (getFormListeners().length) {
    loadGroup('extensions').then((m) => m.callListeners('onSubmitted', { formId, instanceId: instance, entryId: entryId || '' }));
  }
}

/** Whether any add-on wants to prefill forms. */
export const hasInitializers = () => getFormInitializers().length > 0;

/** See runInitializers in formExtensionsRun.js. */
export const runInitializers = (context, schema, stepCount, apply) =>
  loadGroup('extensions').then((m) => m.runInitializers(context, schema, stepCount, apply));
