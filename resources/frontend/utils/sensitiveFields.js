/**
 * The one rule for which answers must never leave the browser's own form
 * state: drafts in sessionStorage (formDraft.js) and values handed to
 * add-ons (formExtensions.js) both use it.
 */
import { columnFields } from './columnFields';

/** Types whose values must never be written to storage or handed to add-ons. */
export const SKIP_TYPE = /^(password|file|file_upload|image_upload|signature|payment|captcha|recaptcha|hcaptcha|turnstile)/;

/** Key => field node for every field the renderer shows. A repeater's own children are not listed. */
function fieldsByKey(list, out = {}) {
  (Array.isArray(list) ? list : []).forEach((f) => {
    if (!f || typeof f !== 'object') return;
    const k = f.config?.key || f.key;
    if (k && f.type) out[k] = f;
    if (f.type === 'repeat_container') return;
    fieldsByKey(f.children, out);
    fieldsByKey(f.fields, out);
    (Array.isArray(f.columns) ? f.columns : []).forEach((c) => fieldsByKey(columnFields(c), out));
  });
  return out;
}

/** The safe part of one answer, or undefined to drop it. Fails closed. */
function safeValue(value, field) {
  if (!field || SKIP_TYPE.test(field.type)) return undefined;
  if (field.type !== 'repeat_container') return value;
  if (!Array.isArray(value)) return undefined;
  const children = fieldsByKey(field.children || field.fields);
  return value.map((row) => {
    const kept = {};
    if (row && typeof row === 'object') {
      Object.keys(row).forEach((k) => {
        const v = safeValue(row[k], children[k]);
        if (v !== undefined) kept[k] = v;
      });
    }
    return kept;
  });
}

/** Keep only answers to fields that are in the schema and are safe to store. */
export function allowed(values, schema) {
  const fields = fieldsByKey(schema?.fields);
  const out = {};
  Object.keys(values || {}).forEach((k) => {
    const v = safeValue(values[k], fields[k]);
    if (v !== undefined) out[k] = v;
  });
  return out;
}
