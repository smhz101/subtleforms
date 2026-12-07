import { __ } from '@wordpress/i18n';

/**
 * The words and colour of the status line on a service tile.
 *
 * @param {boolean} enabled    The service's switch.
 * @param {boolean} configured The service has an accepted key (or is set up).
 * @param {string}  local      A line from the service itself ("Not installed"); it wins when set.
 * @param {boolean} failed     The saved key was refused (known once the service was opened or tested this session).
 * @return {{status: string, statusLabel: string}} Colour key and words.
 */
export function tileStatus(enabled, configured, local = '', failed = false) {
  if (local) return { status: 'warn', statusLabel: local };
  if (!enabled) return { status: 'off', statusLabel: __('Off', 'subtleforms') };
  if (failed) return { status: 'warn', statusLabel: __('Needs attention', 'subtleforms') };
  if (configured) return { status: 'on', statusLabel: __('Connected', 'subtleforms') };
  return { status: 'off', statusLabel: __('Not set up', 'subtleforms') };
}
