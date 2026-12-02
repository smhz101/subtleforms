import { getSlotItems } from '../../shared/extend';
import { allowed } from '../utils/sensitiveFields';
import SlotItemBoundary from '../../shared/SlotItemBoundary';

/**
 * Items add-ons put next to the Submit and Next buttons (slot `form.actions`,
 * 2.14.0). Draws nothing when no add-on registered one. Each item sits in an
 * error boundary, so a broken one cannot take the form down.
 */
export default function FormActions({ rawValues, schema, ...props }) {
  const getValues = () => allowed(rawValues(), schema);
  return getSlotItems('form.actions').map((item) => {
    const Item = item.component;
    return (
      <SlotItemBoundary key={item.id}>
        <Item {...props} getValues={getValues} />
      </SlotItemBoundary>
    );
  });
}
