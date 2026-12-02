import { getSlotItems } from '../../shared/extend';
import { allowed } from '../utils/sensitiveFields';
import SlotItemBoundary from '../../shared/SlotItemBoundary';

/**
 * The answers that were really sent. A path in the payload wins (it is already
 * pruned of hidden fields); containers and repeater rows are walked.
 */
export function sentValues(values, payload, prefix = '') {
  if (!payload) return values || {};
  const has = (path) => Object.keys(payload || {}).some((p) => p === path || p.startsWith(`${path}.`));
  const isArr = Array.isArray(values);
  const out = isArr ? [] : {};
  Object.keys(values || {}).forEach((k) => {
    const path = `${prefix}${k}`;
    const v = values[k];
    if (!has(path)) return;
    if (payload && Object.prototype.hasOwnProperty.call(payload, path)) out[k] = payload[path];
    else if (v && typeof v === 'object') out[k] = sentValues(v, payload, `${path}.`);
    else out[k] = v;
  });
  return out;
}

/**
 * Items add-ons put under the inline confirmation message (slot
 * `form.confirmation.after`, 2.15.0). Draws nothing when none is registered.
 * Each item sits in an error boundary. `values` has no sensitive answers.
 */
export default function ConfirmationAfter({ sent, schema, formId, instanceId }) {
  const items = getSlotItems('form.confirmation.after');
  if (!items.length) return null;
  const props = { formId, instanceId, entryId: sent.entryId, values: allowed(sentValues(sent.values, sent.payload), schema) };
  return (
    <div className='subtleforms-confirmation-after'>
      {items.map((item) => {
        const Item = item.component;
        return (
          <SlotItemBoundary key={item.id}>
            <Item {...props} />
          </SlotItemBoundary>
        );
      })}
    </div>
  );
}
