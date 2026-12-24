/**
 * The Submissions columns a person chose on the View menu.
 *
 * `id` is the first column (who sent the entry). Its key stays `id`, because
 * saved lists use it. `number` is the entry number, a column of its own since
 * 2.18.0. A list saved before that has no `number`: it is added after `id`, as
 * the number was shown inside that column, until the person saves a new list.
 */
const KEY = 'sf_visible_cols';
const VERSION_KEY = 'sf_visible_cols_v';
const VERSION = '2';

export function upgradeColumns(saved, version) {
  if (version === VERSION || !saved.includes('id') || saved.includes('number')) {
    return saved;
  }
  const next = [...saved];
  next.splice(next.indexOf('id') + 1, 0, 'number');
  return next;
}

export function readVisibleColumns(fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? upgradeColumns(saved, localStorage.getItem(VERSION_KEY)) : fallback;
  } catch {
    return fallback;
  }
}

export function saveVisibleColumns(columns) {
  try {
    localStorage.setItem(KEY, JSON.stringify(columns));
    localStorage.setItem(VERSION_KEY, VERSION);
  } catch { /* no-op */ }
}
