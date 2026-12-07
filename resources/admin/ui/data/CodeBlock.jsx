import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { Button } from '../controls';

/** A scrolling monospace block with a Copy button. */
export default function CodeBlock({ code = '', label }) {
  const [status, setStatus] = useState('');
  const fallback = () => {
    const field = document.createElement('textarea');
    field.value = code;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    field.remove();
    return ok;
  };
  const copy = async () => {
    let ok = false;
    try {
      await window.navigator.clipboard.writeText(code);
      ok = true;
    } catch (e) {
      ok = fallback();
    }
    setStatus(ok ? __('Copied', 'subtleforms') : __('Could not copy. Select the text and copy it.', 'subtleforms'));
  };
  return (
    <div className='sf-code-block'>
      <div className='sf-code-block__bar'>
        {label ? <span className='sf-code-block__label'>{label}</span> : <span />}
        <Button variant='secondary' size='compact' onClick={copy}>
          {__('Copy', 'subtleforms')}
        </Button>
      </div>
      <pre className='sf-code-block__code' tabIndex={0} aria-label={label}>
        <code>{code}</code>
      </pre>
      <span className='screen-reader-text' role='status' aria-live='polite'>
        {status}
      </span>
    </div>
  );
}
