import { __ } from '@wordpress/i18n';

const DESCRIPTIONS = {
  brevo: () => __('Add new contacts to your Brevo lists.', 'subtleforms'),
  mailchimp: () => __('Add new contacts to your Mailchimp audiences.', 'subtleforms'),
  kit: () => __('Add new subscribers to your Kit forms and tags.', 'subtleforms'),
  mailpoet: () => __('Add new subscribers to your MailPoet lists.', 'subtleforms'),
  hubspot: () => __('Create and update contacts in HubSpot from your forms.', 'subtleforms'),
};

/**
 * The one line under a service's name: its own `description` when the
 * registration has one, otherwise the built-in line.
 *
 * @param {Object} service Registered service ({ slug, description }).
 * @return {string} Text, or '' for none.
 */
export function serviceDescription(service) {
  return service?.description || DESCRIPTIONS[service?.slug]?.() || '';
}

/**
 * The small tag on a tile. A registration or the server's entry can set `tag`
 * (for example "Pro"); a service that is not one of this plugin's own
 * (`builtin` false) and was not told otherwise is tagged "Extension".
 *
 * @param {Object} service Registered service.
 * @param {Object} entry   The server's entry for it.
 * @return {string} Tag, or '' for none.
 */
export function serviceTag(service, entry) {
  if (service?.tag) return service.tag;
  if (entry?.tag) return entry.tag;
  return entry && entry.builtin === false ? __('Extension', 'subtleforms') : '';
}
