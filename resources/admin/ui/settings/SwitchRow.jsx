import clsx from 'clsx';
import { ToggleControl } from '../controls';

/**
 * Label and help on the left, the switch on the right. The whole label toggles
 * it and names it; the help is its description. The layout is CSS on the kit
 * ToggleControl, so the markup stays the WordPress one.
 */
export default function SwitchRow({ label, help, checked, onChange, disabled, className }) {
  return (
    <ToggleControl
      className={clsx('sf-switch-row', className)}
      label={label}
      help={help}
      checked={!!checked}
      onChange={onChange}
      disabled={disabled}
      __nextHasNoMarginBottom
    />
  );
}
