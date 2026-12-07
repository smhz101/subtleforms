import { ToggleControl } from '../../../ui/controls';
import { __, sprintf } from '@wordpress/i18n';
import { ServiceMark } from './ServiceLogo';
import './serviceTiles.scss';

/**
 * The accessible name of a tile's switch.
 *
 * @param {string} label Service name.
 * @return {string} "Enable Mailchimp".
 */
export function enableLabel(label) {
  return sprintf(
    /* translators: %s: service name */
    __('Enable %s', 'subtleforms'),
    label
  );
}

/**
 * Kept for add-ons that read it: how many columns the old grid used.
 *
 * @param {number} count Number of tiles.
 * @return {{wide: number, medium: number}} Columns on a wide and a medium screen.
 */
export function columnCounts(count) {
  const n = Math.max(1, Number(count) || 1);
  return { wide: Math.min(n, 4), medium: Math.min(n, 2) };
}

/**
 * A grid of service tiles, drawn inside a card: one bordered tile per service
 * with the logo and name on top (opening the service), and below a line with
 * the status on the left and the on and off switch on the right. The columns
 * fill the card, at least 250px each.
 *
 * The name is a button that opens the service. The switch is a separate
 * control, so it works on its own.
 *
 * Public: add-ons reach it as `window.SubtleFormsExtend.ServiceTileGrid`.
 *
 * @param {Object}   props
 * @param {Array}    props.services    [{ slug, label, logo, brandColor, enabled, statusLabel, status, tag }].
 *                                     `logo` is a component receiving { size } or an element; without
 *                                     one the first letter is drawn on `brandColor`. `statusLabel` is the
 *                                     words beside the dot; `status` ('on', 'warn' or 'off') picks its
 *                                     colour (default: on while the service is on). `tag` is a small
 *                                     label next to the name (for example "Pro").
 * @param {Function} props.onOpen      Called with the slug when a tile is clicked.
 * @param {Function} props.onToggle    Called with (slug, enabled) when a switch is used.
 * @param {Object}   props.busy        Map of slug to true while its switch is being saved.
 * @param {Function} props.toggleLabel Optional (label) => accessible name of a switch.
 */
export default function ServiceTileGrid({ services = [], onOpen, onToggle, busy = {}, toggleLabel = enableLabel }) {
  return (
    <ul className='sf-svc-grid'>
      {services.map((service) => {
        const on = !!service.enabled;
        const status = service.status || (on ? 'on' : 'off');
        return (
          <li key={service.slug} className={`sf-svc-tile${on ? ' is-on' : ''}`} data-service={service.slug}>
            <div className='sf-svc-tile__top'>
              <ServiceMark logo={service.logo} label={service.label} brandColor={service.brandColor} enabled={on} />
              <button type='button' className='sf-svc-tile__open' onClick={() => onOpen && onOpen(service.slug)}>
                {service.label}
              </button>
              {service.tag ? <span className='sf-svc-tile__tag'>{service.tag}</span> : null}
            </div>
            <div className='sf-svc-tile__foot'>
              <span className='sf-svc-tile__status' data-status={status}>
                <span className={`sf-svc-tile__dot sf-svc-tile__dot--${status}`} aria-hidden='true' />
                {service.statusLabel}
              </span>
              <span className='sf-svc-tile__toggle'>
                <ToggleControl
                  __nextHasNoMarginBottom
                  label={<span className='screen-reader-text'>{toggleLabel(service.label)}</span>}
                  checked={on}
                  disabled={!!busy[service.slug]}
                  onChange={(checked) => onToggle && onToggle(service.slug, checked)}
                />
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
