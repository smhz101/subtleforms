import { useState } from '@wordpress/element';
import { Spinner } from '../../../ui/loading';
import { InlineNotice } from '../../../ui/settings';
import { __ } from '@wordpress/i18n';
import ServiceDetailHeader from '../serviceTiles/ServiceDetailHeader';
import ExtensionSlot from '../../ExtensionSlot';
import ProBanner from './ProBanner';
import { serviceDescription } from '../serviceTiles/serviceInfo';
import ServiceSettings from './ServiceSettings';
import { announceService, isConnected, pageData } from './api';
import { useServiceState, useSetServiceEnabled, useStoreServiceState } from './queries';
import './emailMarketing.scss';

/**
 * One service's screen, drawn in place of the grid: a header (back arrow,
 * logo, name, switch), the service's settings, whatever an add-on draws in
 * the `email_marketing.service.settings` slot, and the note about Pro.
 *
 * Switching the header toggle off keeps the key and settings and goes back to
 * the grid.
 *
 * @param {Object}   props
 * @param {Object}   props.service  Registered service ({ slug, label, icon, brandColor, settingsComponent }).
 * @param {Function} props.onBack   Return to the grid.
 * @param {Function} props.onToggle Called with (slug, enabled) after the switch changed on the server.
 * @param {boolean}  props.enabled  The switch, as the grid last knew it.
 */
export default function ServiceDetail({ service, onBack, onToggle, enabled }) {
  const { data: connection, error: queryError } = useServiceState(service.slug);
  const storeState = useStoreServiceState();
  const setEnabled = useSetServiceEnabled();
  const [error, setError] = useState('');
  const loadError = queryError && !connection ? queryError.message || __('Could not load the connection.', 'subtleforms') : '';
  const busy = setEnabled.isPending;
  const Settings = service.settingsComponent || ServiceSettings;
  const toggleId = `sf-em-toggle-${service.slug}`;
  const setConnection = (next) => storeState(service.slug, next);

  const toggle = async (next) => {
    setError('');
    try {
      await setEnabled.mutateAsync({ service: service.slug, enabled: next });
      announceService(service.slug, { enabled: next });
      onToggle(service.slug, next);
      if (!next) onBack();
    } catch (e) {
      setError(e?.message || __('Could not change the switch.', 'subtleforms'));
    }
  };

  const connected = !!connection && isConnected(connection);

  return (
    <div className='sf-ext-stack sf-em-detail' data-service={service.slug}>
      <ServiceDetailHeader
        id={toggleId}
        label={service.label}
        description={serviceDescription(service)}
        logo={service.icon || pageData().services[service.slug]?.logo || undefined}
        brandColor={service.brandColor}
        enabled={!!enabled}
        busy={busy}
        backText={__('Email marketing', 'subtleforms')}
        onBack={onBack}
        onToggle={toggle}
      />

      {error && <InlineNotice status='error'>{error}</InlineNotice>}

      <div className='sf-em-detail__body'>
        {loadError && <InlineNotice status='error'>{loadError}</InlineNotice>}
        {!loadError && !connection && (
          <p role='status' className='sf-em-card__loading'>
            <Spinner size='small' /> {__('Loading…', 'subtleforms')}
          </p>
        )}
        {connection && Settings && (
          <Settings service={service.slug} connection={connection} onConnection={setConnection} />
        )}
        {connection && (
          <ExtensionSlot name='email_marketing.service.settings' service={service.slug} connected={connected} />
        )}
      </div>
      <ProBanner />
    </div>
  );
}
