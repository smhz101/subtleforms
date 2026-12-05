import { forwardRef } from '@wordpress/element';
import Button from './Button';

/**
 * A square icon button with a tooltip. `icon` and `label` are required: the
 * label is the tooltip and the accessible name. `expanded` sets aria-expanded
 * for a button that opens a panel.
 */
const IconButton = forwardRef(({ icon, label, expanded, variant = 'tertiary', ...props }, ref) => (
  <Button {...props} ref={ref} variant={variant} icon={icon} label={label} showTooltip aria-expanded={expanded} />
));
IconButton.displayName = 'SubtleForms.icon-button';
export default IconButton;
