import { useCallback, useEffect, useMemo, useState } from '@wordpress/element';
import { Card, InlineNotice } from '../../../ui/settings';
import { __ } from '@wordpress/i18n';
import Icon from '../../../ui/Icon';
import { BackLink, ScreenHeader } from '../screen/ScreenHeader';
import { goToExtension, hrefForExtension } from '../../settings/extensions/extensionNav';
import ProBanner from './ProBanner';
import ServiceDetail from './ServiceDetail';
import ServiceGrid from './ServiceGrid';
import { announceService, pageData } from './api';
import { useSetServiceEnabled } from './queries';
import { listServices } from './registerBuiltins';
import './emailMarketing.scss';

/**
 * The slug in the address (`#tab=extensions&ext=email_marketing&service=brevo`).
 *
 * @return {string} Slug, or '' for the grid.
 */
export function serviceFromHash() {
  const match = window.location.hash.match(/[#&]service=([\w-]+)/);
  return match ? match[1] : '';
}

/**
 * Put the service in the address. A new entry is added to the history, so the
 * browser's Back button returns to the grid; a refresh stays on the service.
 *
 * @param {string} slug Slug, or '' for the grid.
 */
export function writeServiceToHash(slug) {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  if (slug) {
    params.set('service', slug);
  } else {
    params.delete('service');
  }
  window.history.pushState(null, '', `#${params.toString()}`);
}

/**
 * Settings > Integrations > Email marketing: a grid of the services, and the
 * screen of one service in its place. Services come from the registry
 * (`registerEmailMarketingService`) and the server's list; a tile shows only
 * when both know the slug.
 */
export default function EmailMarketingSettings() {
  const [active, setActive] = useState(serviceFromHash);
  const [enabled, setEnabled] = useState(() => {
    const map = {};
    Object.entries(pageData().services).forEach(([slug, entry]) => {
      map[slug] = !!entry?.enabled;
    });
    return map;
  });
  const [busy, setBusy] = useState({});
  const [error, setError] = useState('');
  const setServiceEnabled = useSetServiceEnabled();

  const services = useMemo(() => {
    const server = pageData().services;
    return listServices().filter((s) => server[s.slug] && server[s.slug].available !== false);
    // The registry can grow while the page loads; the list is read again on every address change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // The browser's Back and Forward buttons, and a hash edited by hand.
  useEffect(() => {
    const sync = () => setActive(serviceFromHash());
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const open = useCallback((slug) => {
    writeServiceToHash(slug);
    setActive(slug);
  }, []);

  const setSwitch = useCallback((slug, value) => {
    setEnabled((current) => ({ ...current, [slug]: value }));
  }, []);

  // Off from the grid just switches the service off. On switches it on and
  // opens its screen, where the key goes.
  const toggleFromGrid = useCallback(
    async (slug, value) => {
      setError('');
      setBusy((current) => ({ ...current, [slug]: true }));
      setSwitch(slug, value);
      try {
        await setServiceEnabled.mutateAsync({ service: slug, enabled: value });
        announceService(slug, { enabled: value });
        if (value) open(slug);
      } catch (e) {
        setSwitch(slug, !value);
        setError(e?.message || __('Could not change the switch.', 'subtleforms'));
      }
      setBusy((current) => ({ ...current, [slug]: false }));
    },
    [open, setSwitch, setServiceEnabled]
  );

  const current = active ? services.find((s) => s.slug === active) : null;

  if (current) {
    return (
      <div className='sf-ext-stack sf-em'>
        <ServiceDetail
          key={current.slug}
          service={current}
          enabled={!!enabled[current.slug]}
          onToggle={setSwitch}
          onBack={() => open('')}
        />
      </div>
    );
  }

  return (
    <div className='sf-ext-stack sf-em'>
      <BackLink label={__('Integrations', 'subtleforms')} href={hrefForExtension('')} onBack={() => goToExtension('')} />
      <ScreenHeader
        icon={<Icon.Mail size={20} aria-hidden='true' />}
        title={__('Email marketing', 'subtleforms')}
        description={__(
          'Add people who fill in a form to your email list. Switch a service on, connect your account, then turn it on for each form under Form settings > Integrations.',
          'subtleforms'
        )}
      />
      {error && <InlineNotice status='error'>{error}</InlineNotice>}
      <Card title={__('Services', 'subtleforms')} description={__('Switch a service on to connect it. Open it to add your key and choose its options.', 'subtleforms')}>
        <ServiceGrid services={services} enabled={enabled} busy={busy} onOpen={open} onToggle={toggleFromGrid} />
      </Card>
      <ProBanner />
    </div>
  );
}
