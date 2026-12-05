import { forwardRef } from '@wordpress/element';
import clsx from 'clsx';
import Button from './Button';
import Icon from '../Icon';

/**
 * A square icon button with a tooltip. `label` is required (it is the tooltip and
 * the accessible name). Keeps the 2.15.0 gear defaults: `icon` is the gear of
 * Display options, `variant` is secondary, `expanded` sets aria-expanded.
 */
const IconButton = forwardRef(
  ({ icon = <Icon.Settings size={16} />, label, expanded, variant = 'secondary', className, ...props }, ref) => (
    <Button
      {...props}
      ref={ref}
      variant={variant}
      className={clsx('sf-sub-gear__toggle', className)}
      icon={icon}
      label={label}
      showTooltip
      aria-expanded={expanded}
    />
  )
);
IconButton.displayName = 'SubtleForms.icon-button';
export default IconButton;
