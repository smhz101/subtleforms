import { useState, useRef, useEffect } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { Button, TextControl } from '../controls';
import Field from './Field';
import useConfirm from '../modals/useConfirm';

/**
 * A stored secret key. The server never sends the real value, only `mask` for a
 * saved key and '' for none. Closed, it shows Saved or Not added yet and one
 * button; the password input exists only after Add or Replace, so password
 * managers have nothing to fill on load. Cancel gives back the value from before
 * it opened. Remove (after a confirm) empties it, and saving an empty value clears the stored key.
 */
export default function SecretField({
  label,
  help,
  value,
  onChange,
  error,
  unreadableMessage,
  addLabel = __('Add secret key', 'subtleforms'),
  replaceLabel = __('Replace', 'subtleforms'),
  savedLabel = __('Saved', 'subtleforms'),
  emptyLabel = __('Not added yet', 'subtleforms'),
  removeLabel = __('Remove', 'subtleforms'),
  mask = '********',
  removeTitle = __('Remove the saved secret key?', 'subtleforms'),
  removeMessage = __('Anything that uses this key stops working until you add a new one.', 'subtleforms'),
  actions,
  generate,
  generateLabel = __('Generate', 'subtleforms'),
}) {
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const original = useRef('');
  const emitted = useRef(value);
  const wrap = useRef(null);
  const ask = useConfirm();
  const saved = value === mask || (value !== '' && !open);

  const emit = (next) => {
    emitted.current = next;
    onChange(next);
  };

  // A value that changed without the person typing (a save, a discard, a reset) closes the input.
  useEffect(() => {
    if (open && value !== emitted.current) setOpen(false);
  }, [value, open]);

  useEffect(() => {
    if (!open) setRevealed(false);
  }, [open]);

  useEffect(() => {
    if (open) wrap.current?.querySelector('input')?.focus();
  }, [open]);

  const begin = () => {
    original.current = value;
    emitted.current = value;
    setOpen(true);
  };
  // A new secret is shown in plain text once, so it can be copied before it is saved.
  const make = () => {
    if (!open) begin();
    emit(generate());
    setRevealed(true);
    setOpen(true);
  };
  const generateButton = generate ? (
    <Button variant='secondary' onClick={make}>
      {generateLabel}
    </Button>
  ) : null;
  const cancel = () => {
    // Nothing typed, nothing to give back: the form stays clean.
    if (emitted.current !== original.current) emit(original.current);
    setOpen(false);
  };
  const remove = async () => {
    const yes = await ask({
      title: removeTitle,
      message: removeMessage,
      confirmLabel: __('Remove', 'subtleforms'),
      cancelLabel: __('Keep', 'subtleforms'),
      destructive: true,
    });
    if (yes) {
      onChange('');
    }
  };

  if (open) {
    return (
      <Field label={label} help={help} error={error}>
        <div ref={wrap} className='sf-secret-field__open'>
          <TextControl
            __nextHasNoMarginBottom
            type={revealed ? 'text' : 'password'}
            value={value === mask ? '' : value}
            // Emptying the box never clears a saved key; Remove does that.
            onChange={(next) => {
              setRevealed(false);
              emit(next === '' ? original.current : next);
            }}
            autoComplete='new-password'
            data-1p-ignore='true'
            data-lpignore='true'
            data-bwignore='true'
            data-form-type='other'
            spellCheck={false}
          />
          {generateButton}
          <Button variant='tertiary' onClick={cancel}>
            {__('Cancel', 'subtleforms')}
          </Button>
        </div>
        {revealed && <p className='sf-secret-field__hint'>{__('Copy this secret now. After you save, it is not shown again.', 'subtleforms')}</p>}
      </Field>
    );
  }

  return (
    <Field label={label} help={help} error={error}>
      <div className='sf-secret-field__closed'>
        {saved ? (
          <>
            <span className='sf-secret-field__status'>
              <svg width='16' height='16' viewBox='0 0 24 24' aria-hidden='true' focusable='false'>
                <path d='m5 12.5 4.5 4.5L19 7.5' fill='none' stroke='currentColor' strokeWidth='2.4' />
              </svg>
              {savedLabel}
            </span>
            <Button variant='secondary' onClick={begin}>
              {replaceLabel}
            </Button>
            {generateButton}
            <Button variant='tertiary' isDestructive onClick={remove}>
              {removeLabel}
            </Button>
            {actions}
          </>
        ) : (
          <>
            <span className={unreadableMessage ? 'sf-secret-field__status is-danger' : 'sf-secret-field__status is-muted'}>
              {unreadableMessage || emptyLabel}
            </span>
            <Button variant='secondary' onClick={begin}>
              {addLabel}
            </Button>
            {generateButton}
            {actions}
          </>
        )}
      </div>
    </Field>
  );
}
