import { __, sprintf } from '@wordpress/i18n';

/** "No published forms match ..." for each tab. */
function noMatchTitle(searchTerm, statusFilter) {
  /* translators: %s: search text */
  const all = __('No forms match "%s"', 'subtleforms');
  const titles = {
    /* translators: %s: search text */
    published: __('No published forms match "%s"', 'subtleforms'),
    /* translators: %s: search text */
    draft: __('No drafts match "%s"', 'subtleforms'),
    /* translators: %s: search text */
    archived: __('No archived forms match "%s"', 'subtleforms'),
    /* translators: %s: search text */
    trash: __('No forms in the Trash match "%s"', 'subtleforms'),
  };
  return sprintf(titles[statusFilter] || all, searchTerm);
}

/**
 * Empty-state copy for the forms table.
 *
 * Search wins over the filters, and both win over the tab. The first-install message is only for an empty
 * All list; every other tab says what that view is missing.
 *
 * @param {string} searchTerm
 * @param {string} statusFilter
 * @param {boolean} filtered A filter is in use.
 * @return {{ title: string, text: string, showCreate: boolean, showClear: boolean, showClearFilters: boolean, showSearchAll: boolean }}
 */
export function formsEmptyState(searchTerm, statusFilter = 'all', filtered = false) {
  const plain = { showCreate: false, showClear: false, showClearFilters: filtered, showSearchAll: false };
  if (searchTerm) {
    return {
      ...plain,
      title: noMatchTitle(searchTerm, statusFilter),
      text: filtered
        ? __('Try a different name, or clear the search or the filters.', 'subtleforms')
        : __('Try a different name, or clear the search.', 'subtleforms'),
      showClear: true,
      showSearchAll: statusFilter !== 'all',
    };
  }

  if (filtered) {
    return {
      ...plain,
      title: __('No forms match these filters', 'subtleforms'),
      text: __('Change a filter, or clear them to see every form in this tab.', 'subtleforms'),
    };
  }

  switch (statusFilter) {
    case 'trash':
      return {
        ...plain,
        title: __('The Trash is empty', 'subtleforms'),
        text: __('Forms you move to the Trash show up here until you restore or delete them.', 'subtleforms'),
      };
    case 'draft':
      return {
        ...plain,
        title: __('No draft forms', 'subtleforms'),
        text: __('Drafts you are still editing will show up here.', 'subtleforms'),
      };
    case 'published':
      return {
        ...plain,
        title: __('No published forms', 'subtleforms'),
        text: __('Forms you publish will show up here.', 'subtleforms'),
      };
    case 'archived':
      return {
        ...plain,
        title: __('No archived forms', 'subtleforms'),
        text: __('Forms you archive will show up here. Their entries are kept.', 'subtleforms'),
      };
    case 'all':
      return {
        ...plain,
        title: __('Make your first form', 'subtleforms'),
        text: __('Start from a template or a blank form, or bring your forms over from another plugin.', 'subtleforms'),
        showCreate: true,
      };
    default:
      return {
        ...plain,
        title: __('No forms here', 'subtleforms'),
        text: __('Nothing in this view yet.', 'subtleforms'),
      };
  }
}
