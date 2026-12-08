import { useEffect, useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { Button } from '../../ui/controls';
import { InlineNotice } from '../../ui/settings';

/** How long a success notice stays. */
export const NOTICE_MS = 5000;

/**
 * The notice at the top of Settings after a save or a failed load. It has a
 * Dismiss button. A success hides itself after five seconds; the timer stops
 * while the pointer is over it or focus is inside it and starts again (with the
 * time that was left) afterwards. An error stays until it is dismissed. Square
 * corners (InlineNotice); a success is a polite live region, an error an alert.
 *
 * @param {Object}   props
 * @param {{type: string, text: string}} props.message  The message.
 * @param {Function} props.onRemove Called to hide it.
 */
export default function SettingsNotice({ message, onRemove }) {
  const left = useRef(NOTICE_MS);
  const started = useRef(0);
  const timer = useRef(null);
  const auto = message.type === 'success';

  const stop = () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
      left.current = Math.max(0, left.current - (Date.now() - started.current));
    }
  };
  const start = () => {
    if (!auto || timer.current) return;
    started.current = Date.now();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      onRemove();
    }, left.current);
  };

  // A new message starts the clock again.
  useEffect(() => {
    left.current = NOTICE_MS;
    start();
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  return (
    <div className='sf-settings__notice' onMouseEnter={stop} onMouseLeave={start} onFocus={stop} onBlur={start}>
      <InlineNotice
        status={message.type === 'error' ? 'error' : 'success'}
        actions={
          <Button variant='tertiary' onClick={onRemove}>
            {__('Dismiss', 'subtleforms')}
          </Button>
        }>
        {message.text}
      </InlineNotice>
    </div>
  );
}
