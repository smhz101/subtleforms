import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { Button } from '../controls';

/** A scrolling monospace block with a Copy button. */
export default function CodeBlock({ code = '', label }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await window.navigator.clipboard.writeText(code);
      setCopied(true);
    } catch (e) {
      setCopied(false);
    }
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
        {copied ? __('Copied', 'subtleforms') : ''}
      </span>
    </div>
  );
}
