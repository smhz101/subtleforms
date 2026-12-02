import { getSlotItems } from '../../shared/extend';
import { SlotItemBoundary } from '../../admin/components/ExtensionSlot';

/**
 * Items add-ons put next to the Submit and Next buttons (slot `form.actions`,
 * 2.14.0). Draws nothing when no add-on registered one. Each item sits in an
 * error boundary, so a broken one cannot take the form down.
 */
export default function FormActions(props) {
  return getSlotItems('form.actions').map((item) => {
    const Item = item.component;
    return (
      <SlotItemBoundary key={item.id}>
        <Item {...props} />
      </SlotItemBoundary>
    );
  });
}
