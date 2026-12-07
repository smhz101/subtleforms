import { useState, useRef, useEffect } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { Button, TextControl } from '../controls';
import Field from './Field';
import InlineNotice from './InlineNotice';
import useConfirm from '../modals/useConfirm';

/**
 * A stored secret key. The server never sends the real value, only `mask` for a
 * saved key and '' for none. Closed, it is a row: the label with a status badge
 * (Saved, Not added yet, Needs a new secret), one line of help, and on the right
 * Replace and Remove, or Add secret key. The password input exists only after
 * Add or Replace, so password managers have nothing to fill on load; Generate
 * lives there (when `generate` is given) and shows the new secret once, with
 * Copy. Cancel gives back the value from before it opened. Remove (after a
 * confirm) empties it, and saving an empty value clears the stored key.
 * `note` is an optional node drawn under the row (for example a strip about how
 * the secret is used).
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
  note,
}) {
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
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
    setCopied(false);
    setRevealed(true);
    setOpen(true);
  };
  const copy = () => {
    window.navigator?.clipboard?.writeText?.(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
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

  const cancelButton = (
    <Button variant='tertiary' onClick={cancel}>
      {__('Cancel', 'subtleforms')}
    </Button>
  );

  if (open) {
    return (
      <div className='sf-secret-field'>
        <Field label={label} help={help} error={error}>
          <div ref={wrap} className='sf-secret-field__open'>
            <TextControl
              __nextHasNoMarginBottom
              className={revealed ? 'sf-secret-field__generated' : undefined}
              type={revealed ? 'text' : 'password'}
              readOnly={revealed}
              placeholder={__('Paste or type a secret', 'subtleforms')}
              value={value === mask ? '' : value}
              // Emptying the box never clears a saved key; Remove does that.
              onChange={(next) => emit(next === '' ? original.current : next)}
              autoComplete='new-password'
              data-1p-ignore='true'
              data-lpignore='true'
              data-bwignore='true'
              data-form-type='other'
              spellCheck={false}
            />
            {revealed && (
              <Button variant='secondary' onClick={copy}>
                {copied ? __('Copied', 'subtleforms') : __('Copy', 'subtleforms')}
              </Button>
            )}
            {generate && (
              <Button variant={revealed ? 'tertiary' : 'secondary'} onClick={make}>
                {revealed ? __('Generate again', 'subtleforms') : generateLabel}
              </Button>
            )}
            {cancelButton}
          </div>
          {revealed && (
            <InlineNotice status='warning' className='sf-secret-field__hint'>
              {__('Copy this secret now. After you save, it is not shown again.', 'subtleforms')}
            </InlineNotice>
          )}
        </Field>
        {note}
      </div>
    );
  }

  const status = saved
    ? { text: savedLabel, tone: 'ok' }
    : unreadableMessage
      ? { text: __('Needs a new secret', 'subtleforms'), tone: 'danger' }
      : { text: emptyLabel, tone: 'muted' };

  return (
    <div className='sf-secret-field'>
      <div className='sf-secret-row'>
        <div className='sf-secret-row__text'>
          <div className='sf-secret-row__title'>
            <p className='sf-field__label'>{label}</p>
            <span className={`sf-secret-row__badge is-${status.tone}`}>
              <span aria-hidden='true' className='sf-secret-row__dot' />
              {status.text}
            </span>
          </div>
          {(error || unreadableMessage || help) && (
            <p className={error ? 'sf-field__note sf-field__error' : 'sf-field__note sf-field__help'}>{error || unreadableMessage || help}</p>
          )}
        </div>
        <div className='sf-secret-row__actions'>
          {saved ? (
            <>
              <Button variant='secondary' onClick={begin}>
                {replaceLabel}
              </Button>
              <Button variant='tertiary' isDestructive onClick={remove}>
                {removeLabel}
              </Button>
            </>
          ) : (
            <Button variant='secondary' onClick={begin}>
              {addLabel}
            </Button>
          )}
          {actions}
        </div>
      </div>
      {note}
    </div>
  );
}
