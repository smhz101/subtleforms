import { __, sprintf } from '@wordpress/i18n';

/**
 * "All forms" first, then every form as "Title (#id)" so two forms with the
 * same title can be told apart.
 */
export function buildFormOptions(forms) {
  return [
    { label: __('All forms', 'subtleforms'), value: 'all' },
    ...(Array.isArray(forms) ? forms : []).map((form) => ({
      label: sprintf(
        /* translators: 1: form title, 2: form id */
        __('%1$s (#%2$d)', 'subtleforms'),
        form.title || __('(no title)', 'subtleforms'),
        form.id
      ),
      value: String(form.id),
    })),
  ];
}

/**
 * The options of the Form filter. While the forms load, the current choice is
 * still in the list, so a form picked before stays visible.
 */
export function formFilterOptions(forms, value) {
  const options = buildFormOptions(forms);
  if (options.some((option) => option.value === value)) {
    return options;
  }
  return [
    ...options,
    {
      label: sprintf(
        /* translators: %d: form id */
        __('Form #%d', 'subtleforms'),
        Number(value)
      ),
      value,
    },
  ];
}
