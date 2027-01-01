/**
 * Notices add-ons attach to a permanent delete (2.12.0) and to a move to the
 * Trash (2.18.0).
 *
 * Asks the server what to warn about before the confirm opens. A slow or
 * failed answer never blocks the action: it resolves to an empty list.
 */

import { apiPost } from './api';

export const DELETE_NOTICES_TIMEOUT = 2000;

/**
 * @param {Object}   args
 * @param {string}   args.type      forms, entries, trash or move_to_trash.
 * @param {number[]} [args.ids]     Ids about to be deleted or moved.
 * @param {number}   [args.formId]  Form scope for the trash.
 * @param {Object}   [args.match]   With move_to_trash: the list filters of the
 *                                  view, in place of ids.
 * @return {Promise<string[]>}
 */
export function fetchDeleteNotices({ type, ids = [], formId, match }) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve([]), DELETE_NOTICES_TIMEOUT);
  });
  const ask = apiPost(
    '/delete-notices',
    match ? { type, match: true, ...match } : { type, ids, ...(formId ? { form_id: formId } : {}) }
  )
    .then(({ ok, body }) => {
      const list = ok ? body?.data?.notices : [];
      return Array.isArray(list) ? list.filter((n) => typeof n === 'string' && n.trim() !== '') : [];
    })
    .catch(() => []);
  return Promise.race([ask, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Latest-request guard for one screen. Only the reply to the newest request
 * may open a confirm, so a late reply for an earlier row cannot retarget it.
 *
 * @return {{next: () => number, isLatest: (token: number) => boolean}}
 */
export function createNoticesGuard() {
  let latest = 0;
  return {
    next: () => ++latest,
    isLatest: (token) => token === latest,
  };
}
