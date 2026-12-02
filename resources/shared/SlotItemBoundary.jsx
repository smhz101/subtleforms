import { Component } from '@wordpress/element';

/** One broken add-on item draws nothing instead of taking the page down. */
export default class SlotItemBoundary extends Component {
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
