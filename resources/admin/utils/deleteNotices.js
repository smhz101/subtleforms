/**
 * Notices add-ons attach to a permanent delete (2.12.0).
 *
 * Asks the server what to warn about before the confirm opens. A slow or
 * failed answer never blocks the delete: it resolves to an empty list.
 */

import { apiPost } from './api';

export const DELETE_NOTICES_TIMEOUT = 2000;

/**
 * @param {Object}   args
 * @param {string}   args.type      forms, entries or trash.
 * @param {number[]} [args.ids]     Ids about to be deleted.
 * @param {number}   [args.formId]  Form scope for the trash.
 * @return {Promise<string[]>}
 */
export function fetchDeleteNotices({ type, ids = [], formId }) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve([]), DELETE_NOTICES_TIMEOUT);
  });
  const ask = apiPost('/delete-notices', { type, ids, ...(formId ? { form_id: formId } : {}) })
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
