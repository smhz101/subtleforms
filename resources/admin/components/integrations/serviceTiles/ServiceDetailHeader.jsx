import { Button, ToggleControl } from '../../../ui/controls';
import { __ } from '@wordpress/i18n';
import Icon from '../../../ui/Icon';
import { BackLink, ScreenHeader } from '../screen/ScreenHeader';
import { ServiceMark } from './ServiceLogo';
import './serviceTiles.scss';

/**
 * The top of one service's screen: a "← Email marketing" style back link, then
 * a header row with the logo, the name, one line about it and the on and off
 * switch on the right.
 *
 * Public: add-ons reach it as `window.SubtleFormsExtend.ServiceDetailHeader`.
 *
 * @param {Object}   props
 * @param {string}   props.label       Service name.
 * @param {string}   props.description One line under the name.
 * @param {Function} props.logo        Logo component receiving { size }, or an element.
 * @param {string}   props.brandColor  Colour of the letter square when there is no logo.
 * @param {boolean}  props.enabled     Whether the service is on.
 * @param {Function} props.onBack      Back to the grid.
 * @param {Function} props.onToggle    Called with the new state of the switch.
 * @param {string}   props.toggleLabel Accessible name of the switch (default "Enable <name>").
 * @param {string}   props.backText    Visible text of the back link ("Email marketing"). Without it the old bordered arrow button is drawn.
 * @param {string}   props.backLabel   Accessible name of the old back button.
 * @param {boolean}  props.busy        The switch is being saved.
 * @param {string}   props.id          Id of the element that holds the switch (the WordPress toggle sets its own input id).
 */
export default function ServiceDetailHeader({
  label,
  description,
  logo,
  brandColor,
  enabled,
  onBack,
  onToggle,
  toggleLabel,
  backText,
  backLabel,
  busy = false,
  id,
}) {
  const toggleId = id || `sf-svc-toggle-${String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const toggle = (
    <span className='sf-svc-head__switch' id={toggleId}>
      <ToggleControl
        __nextHasNoMarginBottom
        label={
          toggleLabel ? (
            <>
              <span aria-hidden='true'>{enabled ? __('Enabled', 'subtleforms') : __('Disabled', 'subtleforms')}</span>
              <span className='sf-sr-only'>{toggleLabel}</span>
            </>
          ) : enabled ? (
            __('Enabled', 'subtleforms')
          ) : (
            __('Disabled', 'subtleforms')
          )
        }
        checked={!!enabled}
        disabled={!!busy}
        onChange={(checked) => onToggle && onToggle(checked)}
      />
    </span>
  );

  if (backText) {
    return (
      <>
        <BackLink label={backText} onBack={onBack} />
        <ScreenHeader bareIcon icon={<ServiceMark logo={logo} label={label} brandColor={brandColor} enabled={!!enabled} size={40} />} title={label} description={description}>
          {toggle}
        </ScreenHeader>
      </>
    );
  }

  return (
    <header className='sf-svc-head'>
      <Button
        className='sf-svc-head__back'
        icon={<Icon.ArrowLeft size={16} aria-hidden='true' />}
        label={backLabel || __('Back', 'subtleforms')}
        onClick={onBack}
      />
      <span className='sf-svc-head__logo'>
        {logo ? <ServiceMark logo={logo} label={label} brandColor={brandColor} enabled={!!enabled} size={32} /> : null}
      </span>
      <h3 className='sf-svc-head__title'>{label}</h3>
      {toggle}
    </header>
  );
}
