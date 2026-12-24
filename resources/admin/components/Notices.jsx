import { useSelect, useDispatch } from '@wordpress/data';
import { NoticeList, SnackbarList } from '@wordpress/components';
import { store as noticesStore } from '@wordpress/notices';
import { createPortal, useMemo } from '@wordpress/element';
import clsx from 'clsx';
import { NOTICES_CONTEXT } from '../ui/feedback/useNotices';
import './Notices.scss';

export default function Notices() {
  // The SubtleForms context (useNotices) and the default one older screens
  // still dispatch to; an id shows once.
  const notices = useSelect((select) => {
    const store = select(noticesStore);
    const all = new Map();
    [...store.getNotices(), ...store.getNotices(NOTICES_CONTEXT)].forEach((notice) => all.set(notice.id, notice));
    return [...all.values()];
  }, []);
  const dispatch = useDispatch(noticesStore);
  const removeNotice = (id) => {
    dispatch.removeNotice(id);
    dispatch.removeNotice(id, NOTICES_CONTEXT);
  };

  const regularNotices = notices.filter((notice) => notice.type !== 'snackbar');
  const snackbarNotices = notices.filter(
    (notice) => notice.type === 'snackbar'
  );

  // Compute left offset to align with the WP content area (accounts for sidebar width).
  // getBoundingClientRect() on #wpcontent gives the viewport-relative left edge.
  const snackbarLeft = useMemo(() => {
    const el = document.getElementById('wpcontent');
    if (!el) return 20;
    return el.getBoundingClientRect().left + 20;
  }, [snackbarNotices.length]);

  return (
    <>
      {/* Regular notices - inline, only render wrapper when notices exist */}
      {regularNotices.length > 0 && (
        <div className='sf-notices-wrapper'>
          <NoticeList
            className='subtleforms-notices'
            notices={regularNotices}
            onRemove={removeNotice}
          />
        </div>
      )}

      {/* Snackbars - fixed bottom-left portal, aligned to WP content area */}
      {snackbarNotices.length > 0 &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              bottom: '24px',
              left: `${snackbarLeft}px`,
              maxWidth: `calc(100vw - ${snackbarLeft + 20}px)`,
              zIndex: 100000,
              // Only the messages take clicks, not the space around them.
              pointerEvents: 'none',
            }}>
            <SnackbarList
              className='subtleforms-snackbars'
              notices={snackbarNotices.map((notice) => ({
                ...notice,
                className: clsx(notice.className, `is-${notice.status || 'info'}`),
              }))}
              onRemove={removeNotice}
            />
          </div>,
          document.body
        )}
    </>
  );
}
