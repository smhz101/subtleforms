import { useId, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import clsx from 'clsx';
import { Button } from '../controls';

/**
 * Whether a file fits an `accept` string: ".json" tokens match the extension,
 * "type/subtype" and "type/*" tokens match the MIME type. Empty accepts all.
 */
function accepts(accept, file) {
  const tokens = String(accept || '')
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.length) {
    return true;
  }
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith('.')) {
      return name.endsWith(token);
    }
    return token.endsWith('/*') ? type.startsWith(token.slice(0, -1)) : type === token;
  });
}

/**
 * A dashed box for a file: a button opens the picker, a dropped file goes to
 * `onFile`. A dropped file that does not fit `accept` shows an error. `icon`
 * and `note` are optional: an icon above the text, a line below the button.
 */
export default function DropZone({ label, help, accept, onFile, disabled, buttonLabel, className, icon, note }) {
  const inputRef = useRef(null);
  const errorId = useId();
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');

  const take = (file) => {
    if (file) {
      setError('');
      onFile(file);
    }
  };

  const drop = (event) => {
    event.preventDefault();
    setOver(false);
    if (disabled) {
      return;
    }
    const file = event.dataTransfer?.files?.[0];
    if (file && !accepts(accept, file)) {
      setError(__('That file type is not supported.', 'subtleforms'));
      return;
    }
    take(file);
  };

  return (
    <div
      className={clsx('sf-dropzone', { 'is-over': over, 'is-disabled': disabled }, className)}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) {
          setOver(true);
        }
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}>
      {icon && <span className='sf-dropzone__icon' aria-hidden='true'>{icon}</span>}
      {label && <p className='sf-dropzone__label'>{label}</p>}
      {help && <p className='sf-dropzone__help'>{help}</p>}
      <Button
        variant='secondary'
        disabled={disabled}
        aria-describedby={error ? errorId : undefined}
        onClick={() => inputRef.current?.click()}>
        {buttonLabel}
      </Button>
      {note && <p className='sf-dropzone__note'>{note}</p>}
      {error && (
        <p className='sf-dropzone__error' id={errorId} role='alert'>
          {error}
        </p>
      )}
      <input
        ref={inputRef}
        type='file'
        accept={accept}
        tabIndex={-1}
        aria-hidden='true'
        disabled={disabled}
        className='sf-dropzone__input'
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          take(file);
        }}
      />
    </div>
  );
}
