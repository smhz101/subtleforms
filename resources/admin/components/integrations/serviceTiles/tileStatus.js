import { __ } from '@wordpress/i18n';

/**
 * The words and colour of the status line on a service tile.
 *
 * @param {boolean} enabled    The service's switch.
 * @param {boolean} configured The service has an accepted key (or is set up).
 * @param {string}  local      A line from the service itself ("Not installed"); it wins when set.
 * @return {{status: string, statusLabel: string}} Colour key and words.
 */
export function tileStatus(enabled, configured, local = '') {
  if (local) return { status: 'warn', statusLabel: local };
  if (!enabled) return { status: 'off', statusLabel: __('Off', 'subtleforms') };
  if (configured) return { status: 'on', statusLabel: __('Connected', 'subtleforms') };
  return { status: 'off', statusLabel: __('Not set up', 'subtleforms') };
}
