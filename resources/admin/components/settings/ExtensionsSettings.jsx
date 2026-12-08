import { Suspense, useEffect, useReducer, useState } from '@wordpress/element';
import clsx from 'clsx';
import { __ } from '@wordpress/i18n';
import WebhooksPanel from './extensions/WebhooksPanel';
import EmailMarketingSettings from '../integrations/emailMarketing/EmailMarketingSettings';
import CrmSettings from '../integrations/crm/CrmSettings';
import { Card } from '../../ui/settings';
import Icon from '../../ui/Icon';
import { BackLink, ScreenHeader } from '../integrations/screen/ScreenHeader';
import PanelSkeleton from '../integrations/screen/PanelSkeleton';
import { IntegrationShellContext } from './extensions/integrationShell';
import { currentExtension, EXT_EVENT, goToExtension, hrefForExtension } from './extensions/extensionNav';
import { getSlotItems } from '../../../shared/extend';
import './extensions/hub.scss';

// Panels add-ons bring are registered in the `settings.extensions` slot with
// the integration slug as id. Webhooks, Email marketing and CRM are the panels this
// plugin ships. The Email marketing and CRM panels are drawn only while the
// integration list carries this plugin's own entry (`builtin`); an add-on that
// lists its own entry under the same slug draws its panel from the slot instead.
const EXTENSION_PANELS = {
  webhooks: WebhooksPanel,
};
const BUILT_IN_WHEN_LISTED = {
  email_marketing: EmailMarketingSettings,
  crm: CrmSettings,
};

// What the hub shows for the integrations this plugin ships. Their panels draw
// their own top (back link, header row) except Webhooks, which gets it here.
const BUILT_IN = {
  webhooks: {
    icon: 'Link',
    tile: () => __('Send each entry as JSON to any URL.', 'subtleforms'),
    header: () =>
      __(
        'Send each entry as JSON to any URL. Add a webhook to a form under Form settings > Notifications; the settings below apply to every webhook action.',
        'subtleforms'
      ),
  },
  email_marketing: { icon: 'Mail', tile: () => __('Add contacts to Brevo, Mailchimp and more.', 'subtleforms') },
  crm: { icon: 'Users', tile: () => __('Create contacts in HubSpot and others.', 'subtleforms') },
};
const OWN_TOP = ['email_marketing', 'crm'];

/**
 * The panel for an integration slug, or null when nothing provides one.
 *
 * @param {string}      slug Integration slug.
 * @param {Object|null} ext  The integration's entry in the list.
 * @return {Function|null} Component.
 */
function panelFor(slug, ext = null) {
  if (BUILT_IN_WHEN_LISTED[slug]) {
    return ext?.builtin === true
      ? BUILT_IN_WHEN_LISTED[slug]
      : getSlotItems('settings.extensions').find((item) => item.id === slug)?.component ?? null;
  }
  return (
    EXTENSION_PANELS[slug] ??
    getSlotItems('settings.extensions').find((item) => item.id === slug)?.component ??
    null
  );
}

/**
 * Slugs to list on the hub: Webhooks, Email marketing, CRM, then what an add-on lists.
 * An entry is shown only when it is available and something draws its panel.
 *
 * @param {Object} extensions Integrations by slug.
 * @return {string[]} Slugs.
 */
export function listedExtensions(extensions) {
  const rank = (slug) => (slug === 'webhooks' ? 0 : slug === 'email_marketing' ? 1 : slug === 'crm' ? 2 : 3);
  const slugs = Object.keys(extensions).sort((a, b) => rank(a) - rank(b));
  return slugs.filter((slug) => {
    const ext = extensions[slug];
    return !!ext && ext.available !== false && !!panelFor(slug, ext);
  });
}

/**
 * Live status of an integration from the settings being edited.
 * Webhooks need no setup. For anything else the status comes from the
 * add-on that lists it.
 *
 * @param {string} slug Integration slug.
 * @param {Object} ext  Status from page load.
 * @return {{enabled: boolean, configured: boolean}} Status.
 */
export function extensionStatus(slug, ext) {
  if (slug === 'webhooks') {
    return { enabled: !!ext?.enabled, configured: true };
  }
  return { enabled: !!ext?.enabled && ext?.available !== false, configured: !!ext?.configured };
}

/**
 * The slot item an add-on registered for an integration, or null.
 *
 * @param {string} slug Integration slug.
 * @return {Object|null} { component, order, title, description, status }.
 */
function slotItemFor(slug) {
  return getSlotItems('settings.extensions').find((item) => item.id === slug) ?? null;
}

/**
 * The dot of an integration on the hub: 'on', 'warn' or 'off'.
 *
 * An add-on can set it itself with a `status` on its slot item (a string, or a
 * function returning one); otherwise it follows the integration's entry in the
 * list (enabled and set up is on, enabled only is warn, anything else is off).
 *
 * @param {string}      slug Integration slug.
 * @param {Object|null} ext  The integration's entry in the list.
 * @return {string} 'on', 'warn' or 'off'.
 */
export function dotFor(slug, ext) {
  const item = slotItemFor(slug);
  const set = typeof item?.status === 'function' ? item.status() : item?.status;
  if (set === 'on' || set === 'warn' || set === 'off') return set;
  const { enabled, configured } = extensionStatus(slug, ext);
  if (enabled && configured) return 'on';
  return enabled ? 'warn' : 'off';
}

const DOT_LABELS = {
  on: () => __('Active', 'subtleforms'),
  warn: () => __('Needs setup', 'subtleforms'),
  off: () => __('Off', 'subtleforms'),
};

/**
 * The icon of an integration: the name of a built-in icon, an element, or a
 * component an add-on gave; the puzzle piece when it gave none.
 *
 * @param {*} icon Icon from the slot item or the list.
 * @return {*} Element.
 */
function iconFor(icon) {
  if (typeof icon === 'string' && Icon[icon]) {
    const Named = Icon[icon];
    return <Named size={18} aria-hidden='true' />;
  }
  if (typeof icon === 'function') {
    const Given = icon;
    return <Given size={18} />;
  }
  if (icon && typeof icon === 'object') return icon;
  return <Icon.Puzzle size={18} aria-hidden='true' />;
}

/** The hub: one card of tiles, one per integration. */
function Hub({ tiles }) {
  return (
    <Card title={__('Connections', 'subtleforms')} description={__('Choose a connection to set it up. Add-ons add their own here.', 'subtleforms')}>
      <ul className='sf-hub'>
        {tiles.map((tile) => (
          <li key={tile.slug}>
            <a
              className='sf-hub__tile'
              href={hrefForExtension(tile.slug)}
              data-ext={tile.slug}
              onClick={(event) => {
                if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                goToExtension(tile.slug);
              }}>
              <span className='sf-hub__name'>
                <span className='sf-hub__icon'>{tile.icon}</span>
                {tile.label}
                {tile.pro && <span className='sf-hub__pro'>{__('Pro', 'subtleforms')}</span>}
              </span>
              {tile.description && <span className='sf-hub__description'>{tile.description}</span>}
              <span className='sf-hub__status' data-status={tile.status}>
                <span className={clsx('sf-hub__dot', `sf-hub__dot--${tile.status}`)} aria-hidden='true' />
                {DOT_LABELS[tile.status]()}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * One integration's screen: the back link, the header row where it is drawn and the panel.
 * The panel can hide the first two with `useIntegrationShell().setHeaderHidden(true)`; the
 * choice is forgotten when another integration is opened (the screen is keyed by slug).
 */
function ExtensionScreen({ slug, ext, settings, updateSetting, fieldErrors }) {
  const [hidden, setHidden] = useState(false);
  const Panel = panelFor(slug, ext);
  const item = slotItemFor(slug);
  const meta = BUILT_IN[slug];
  const ownTop = OWN_TOP.includes(slug) && ext?.builtin === true;
  // The back link is always drawn. The header row is drawn for this plugin's own screens, and for an add-on's
  // only when its slot item sets `shell: true` (it then draws no heading of its own). The text comes from the
  // slot item, or from the list entry (label and description).
  const title = item?.title || item?.label || ext.label || slug;
  const drawsHeader = !ownTop && (!item || item.shell === true || slug === 'webhooks');
  return (
    <IntegrationShellContext.Provider value={{ setHeaderHidden: setHidden }}>
      <div className='sf-ext-stack' data-ext={slug}>
        {!ownTop && !hidden && <BackLink label={__('Integrations', 'subtleforms')} href={hrefForExtension('')} onBack={() => goToExtension('')} />}
        {drawsHeader && !hidden ? (
          <ScreenHeader
            icon={iconFor(item?.icon ?? ext.icon ?? meta?.icon)}
            title={title}
            description={meta?.header?.() || item?.description || ext.description}
          />
        ) : null}
        {Panel ? (
          <Suspense fallback={<PanelSkeleton />}>
            <Panel settings={settings} updateSetting={updateSetting} fieldErrors={fieldErrors} />
          </Suspense>
        ) : null}
      </div>
    </IntegrationShellContext.Provider>
  );
}

/**
 * ExtensionsSettings, the Integrations tab of Settings. With no `ext` in the
 * address it is the hub, a card of tiles (Webhooks, Email marketing, CRM and
 * whatever an add-on lists). A tile opens that integration's screen: a back
 * link, a header row and the cards of the integration.
 *
 * Every screen gets the back link. The header row (icon, title, description)
 * is drawn for this plugin's own screens and, for an add-on, only when its slot
 * item sets `shell: true`; the text comes from the slot item (`title`,
 * `description`, `icon`) or the integration's entry in the list.
 *
 * @param {Object}   props
 * @param {Object}   props.settings      - Full settings object from useSettingsState
 * @param {Function} props.updateSetting - (key, value) => void
 * @param {Object}   props.fieldErrors   - Per-field validation errors
 */
export default function ExtensionsSettings({ settings, updateSetting, fieldErrors = {} }) {
  // Only integrations this site can use are listed. Add-ons add their own
  // through the `subtleforms/admin/integrations` filter.
  const extensions = window.subtleformsAdmin?.extensions ?? {};
  const listed = listedExtensions(extensions);
  const [openSlug, setOpenSlug] = useState(currentExtension);

  // The browser's Back and Forward buttons, a link to the hub or a tile, a hash edited by hand.
  // The Email marketing panel also changes the status dot as soon as a service does.
  const [, refreshStatus] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    const sync = () => setOpenSlug(currentExtension());
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    window.addEventListener(EXT_EVENT, sync);
    window.addEventListener('subtleforms:extension-status', refreshStatus);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
      window.removeEventListener(EXT_EVENT, sync);
      window.removeEventListener('subtleforms:extension-status', refreshStatus);
    };
  }, []);

  if (openSlug && listed.includes(openSlug)) {
    return (
      <ExtensionScreen
        key={openSlug}
        slug={openSlug}
        ext={extensions[openSlug]}
        settings={settings}
        updateSetting={updateSetting}
        fieldErrors={fieldErrors}
      />
    );
  }

  const tiles = listed.map((slug) => {
    const ext = extensions[slug];
    const item = slotItemFor(slug);
    const meta = BUILT_IN[slug];
    return {
      slug,
      label: item?.label || ext.label,
      icon: iconFor(item?.icon ?? ext.icon ?? meta?.icon),
      description: meta ? meta.tile() : item?.description || ext.description,
      pro: !!(item?.pro ?? ext.pro),
      status: dotFor(slug, ext),
    };
  });

  return (
    <div className='sf-ext-stack'>
      <Hub tiles={tiles} />
    </div>
  );
}
