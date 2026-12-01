/**
 * Draws what add-ons registered in an admin slot (registerSlotItem in
 * shared/extend.js). With nothing registered it draws `fallback` (nothing by
 * default).
 */
import { Component } from '@wordpress/element';
import { getSlotItems } from '../../shared/extend';

/** One broken add-on item draws nothing instead of taking the page down. */
export class SlotItemBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // Swallowed on purpose: the add-on's item is dropped, the rest renders.
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function ExtensionSlot({ name, fallback = null, ...props }) {
  const items = getSlotItems(name);
  if (!items.length) {
    return fallback;
  }
  return items.map((item) => {
    const Item = item.component;
    return (
      <SlotItemBoundary key={item.id}>
        <Item {...props} />
      </SlotItemBoundary>
    );
  });
}
