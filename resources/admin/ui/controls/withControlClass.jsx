import { forwardRef } from '@wordpress/element';
import clsx from 'clsx';

/**
 * Wrap a WordPress control: every prop and the ref go through unchanged, and the
 * class `sf-control sf-control--<name>` is merged with any `className`.
 *
 * @param {string}   name      Control name for the modifier class, e.g. `button`.
 * @param {Function} Component The WordPress component.
 * @return {Function} The wrapper.
 */
export default function withControlClass(name, Component) {
  const Control = forwardRef(({ className, ...props }, ref) => (
    <Component {...props} ref={ref} className={clsx('sf-control', `sf-control--${name}`, className)} />
  ));
  Control.displayName = `SubtleForms.${name}`;
  return Control;
}
