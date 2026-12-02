import { getSlotItems } from '../../shared/extend';
import { allowed } from '../utils/sensitiveFields';
import SlotItemBoundary from '../../shared/SlotItemBoundary';

/**
 * Items add-ons put under the inline confirmation message (slot
 * `form.confirmation.after`, 2.15.0). Draws nothing when none is registered.
 * Each item sits in an error boundary. `values` has no sensitive answers.
 */
export default function ConfirmationAfter({ sent, schema, formId, instanceId }) {
  const items = sent ? getSlotItems('form.confirmation.after') : [];
  if (!items.length) return null;
  const props = { formId, instanceId, entryId: sent.entryId, values: allowed(sent.values, schema) };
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
