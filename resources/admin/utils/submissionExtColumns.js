/**
 * Columns add-ons register in the `submissions.columns` slot. Each becomes a
 * column keyed `ext:<id>`. They are visible unless the person unticked them,
 * so a saved column list that predates an add-on still shows its column.
 */
import { getSlotItems } from '../../shared/extend';

export const SLOT_COLUMNS = 'submissions.columns';
const HIDDEN_KEY = 'sf_hidden_ext_cols';

/** [{ key, title, component }] in slot order. */
export function extColumns() {
  return getSlotItems(SLOT_COLUMNS).map((item) => ({
    key: `ext:${item.id}`,
    title: item.title || item.id,
    component: item.component,
  }));
}

export const isExtKey = (key) => typeof key === 'string' && key.startsWith('ext:');

/** The saved column list plus every add-on column not unticked. */
export function withExtVisible(visible, hidden = []) {
  const base = Array.isArray(visible) ? visible : [];
  return [...base.filter((k) => !isExtKey(k)), ...extColumns().map((c) => c.key).filter((k) => !hidden.includes(k))];
}

export function readHiddenExt() {
  try {
    const saved = JSON.parse(localStorage.getItem(HIDDEN_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveHiddenExt(hidden) {
  try {
    localStorage.setItem(HIDDEN_KEY, JSON.stringify(hidden));
  } catch { /* no-op */ }
}
