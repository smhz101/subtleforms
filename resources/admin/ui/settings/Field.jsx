import { useId, useRef, useLayoutEffect, Children, cloneElement, isValidElement } from '@wordpress/element';
import clsx from 'clsx';

/**
 * Label above, help below, an error in place of the help. The control gets the
 * id, `aria-describedby` and `aria-invalid`. `wide` spans both FieldGrid columns.
 * A kit control that draws its own label can pass `label` through its own prop;
 * for those, leave `label` off here and use `help` and `error` only.
 */
export default function Field({ label, help, error, required, id, wide, className, children }) {
  const auto = useId();
  const fieldId = id || `sf-field-${auto}`;
  const noteId = error || help ? `${fieldId}-note` : undefined;
  const root = useRef(null);
  const control = Children.map(children, (child) =>
    isValidElement(child) && typeof child.type !== 'string' ? cloneElement(child, { id: child.props.id || fieldId }) : child
  );
  // WordPress controls manage `aria-describedby` themselves and drop ours, so set it on the control's element.
  useLayoutEffect(() => {
    const el = root.current?.querySelector(`[id="${fieldId}"]`);
    if (!el) return;
    if (noteId) el.setAttribute('aria-describedby', noteId);
    else el.removeAttribute('aria-describedby');
    if (error) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  });
  return (
    <div ref={root} className={clsx('sf-field', { 'sf-field--wide': wide, 'has-error': !!error }, className)}>
      {label && (
        <label className='sf-field__label' htmlFor={fieldId}>
          {label}
          {required && (
            <span className='sf-field__required' aria-hidden='true'>
              {' *'}
            </span>
          )}
        </label>
      )}
      {control}
      {(error || help) && (
        <p id={noteId} className={clsx('sf-field__note', error ? 'sf-field__error' : 'sf-field__help')}>
          {error || help}
        </p>
      )}
    </div>
  );
}
