import { useMemo } from '@wordpress/element';
import { useDispatch } from '@wordpress/data';

/** The WordPress notices store (loaded by wp-notices). */
const NOTICES_STORE = 'core/notices';

/** The notices context of SubtleForms; the admin shell shows it. */
export const NOTICES_CONTEXT = 'subtleforms';

/**
 * Notices through the WordPress notices store.
 *
 * success( text ) is a snackbar that goes away by itself; error, warning and
 * info are inline and dismissible (an error stays until dismissed). Each takes
 * an optional { id }: a repeat with the same id replaces the earlier notice.
 *
 * @return {{success: Function, error: Function, warning: Function, info: Function, remove: Function}}
 */
export default function useNotices() {
  const { createNotice, removeNotice } = useDispatch(NOTICES_STORE);
  return useMemo(() => {
    const add = (status, extra) => (text, { id } = {}) => {
      const options = { context: NOTICES_CONTEXT, isDismissible: true, ...extra };
      if (id) options.id = id;
      createNotice(status, text, options);
    };
    return {
      success: add('success', { type: 'snackbar' }),
      error: add('error'),
      warning: add('warning'),
      info: add('info'),
      remove: (id) => removeNotice(id, NOTICES_CONTEXT),
    };
  }, [createNotice, removeNotice]);
}
