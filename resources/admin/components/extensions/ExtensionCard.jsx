import { useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { Spinner } from '@wordpress/components';
import { Button } from '../../ui/controls';
import { apiClient } from '../../data/apiClient';
import { StatusBadge } from '../../ui/data';
import { getPlanLabels } from './catalog';
import { getExtensionIcon } from './extensionIcons';
import './ExtensionCard.scss';

const POST_KINDS = ['install', 'activate', 'update'];

/** What the site has, for the states that can change. Included and locked are plain text. */
const getStates = () => ({
  active: { tone: 'success', label: __('Active', 'subtleforms') },
  update: { tone: 'info', label: __('Update available', 'subtleforms') },
  installed: { tone: 'neutral', label: __('Installed, off', 'subtleforms') },
  available: { tone: 'info', label: __('Ready to install', 'subtleforms') },
});

/**
 * One extension card, used on every tab: what it is, the plan it comes with,
 * what the site has, and one button for what to do next.
 *
 * install, activate and update POST to /extensions/<kind> with the slug, then
 * call onChanged so the page refetches the catalog.
 */
export default function ExtensionCard({ entry, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [settingsUrl, setSettingsUrl] = useState('');
  const card = useRef(null);
  const acted = useRef(false);

  const plans = getPlanLabels();
  const { action, status } = entry;
  const TileIcon = getExtensionIcon(entry.icon);

  // The pressed button is disabled, then often gone. Keyboard users go on from
  // the card's next button, or from the card. The new state can arrive after
  // the request ends, so this also runs when the state changes.
  useEffect(() => {
    if (busy || !acted.current) {
      return;
    }
    const doc = card.current.ownerDocument;
    if (!doc.activeElement || doc.activeElement === doc.body) {
      (card.current.querySelector('.sf-ext-card__footer .components-button') || card.current).focus();
    }
  }, [busy, status, action?.kind]);

  const planLabel = plans[entry.plan] || entry.plan;
  // In use here, but not connected yet. Other states come first: an extension
  // that is off or has an update says that.
  const needsSetup = !!entry.needsSetup && ['included', 'active'].includes(status);
  const state = needsSetup ? { tone: 'neutral', label: __('Needs setup', 'subtleforms') } : getStates()[status];
  let plainState = __('In your plan', 'subtleforms');
  if (status === 'included') {
    plainState = __('Included', 'subtleforms');
  } else if (status === 'locked') {
    /* translators: %s: plan name, for example Starter. */
    plainState = sprintf(__('%s plan', 'subtleforms'), planLabel);
  }

  const run = async () => {
    acted.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await apiClient.post(`/extensions/${action.kind}`, { slug: entry.slug });
      if (action.kind !== 'update') {
        setSettingsUrl(res?.settingsUrl || entry.settingsUrl || '');
      }
      if (onChanged) {
        await onChanged();
      }
    } catch (err) {
      setError({
        message: err?.message || __('Something went wrong. Try again.', 'subtleforms'),
        downloadUrl: err?.status === 409 ? err?.data?.downloadUrl || err?.meta?.downloadUrl || '' : '',
      });
    } finally {
      setBusy(false);
    }
  };

  // An active extension has nothing left to do here, so its button opens its settings.
  const openUrl = action?.kind === 'settings' ? action.url : (!action && status === 'active' && (entry.settingsUrl || settingsUrl)) || '';
  /* translators: 1: button text, for example Install. 2: extension name. */
  const nameOf = (label) => sprintf(__('%1$s: %2$s', 'subtleforms'), label, entry.title);

  let button = null;
  if (action && POST_KINDS.includes(action.kind)) {
    button = (
      <Button variant='primary' size='compact' isBusy={busy} disabled={busy} aria-label={nameOf(action.label)} onClick={run}>
        {busy ? <Spinner /> : null}
        {action.label}
      </Button>
    );
  } else if (action?.kind === 'plans') {
    button = (
      <Button
        variant='secondary'
        size='compact'
        href={action.url}
        target='_blank'
        rel='noopener noreferrer'
        aria-label={`${nameOf(action.label)} ${__('(opens in a new tab)', 'subtleforms')}`}>
        {action.label}
      </Button>
    );
  } else if (openUrl) {
    const label = action?.label || __('Settings', 'subtleforms');
    button = (
      <Button variant='secondary' size='compact' href={openUrl} aria-label={nameOf(label)}>
        {label}
      </Button>
    );
  }

  return (
    <article ref={card} tabIndex={-1} className='sf-ext-card' data-status={status} data-slug={entry.slug}>
      <header className='sf-ext-card__top'>
        <span className='sf-ext-card__tile' aria-hidden='true'>
          {/^https:\/\//.test(entry.image || '') ? (
            <img className='sf-ext-card__image' src={entry.image} alt={entry.title} width={48} height={48} loading='lazy' />
          ) : (
            <TileIcon className='sf-ext-card__icon' size={22} strokeWidth={1.5} />
          )}
        </span>
        <h3 className='sf-ext-card__title'>{entry.title}</h3>
        <span className={`sf-ext-card__plan${entry.plan === 'free' ? ' is-free' : ''}`}>{planLabel}</span>
      </header>
      <p className='sf-ext-card__desc'>{entry.description}</p>
      <p className='sf-ext-card__by'>{__('By Subtle Forms', 'subtleforms')}</p>
      <footer className='sf-ext-card__footer'>
        {state ? <StatusBadge tone={state.tone}>{state.label}</StatusBadge> : <span className='sf-ext-card__state'>{plainState}</span>}
        {button}
      </footer>
      {settingsUrl && !openUrl && !error ? (
        <p className='sf-ext-card__note'>
          <a href={settingsUrl}>{__('Open settings', 'subtleforms')}</a>
        </p>
      ) : null}
      {error ? (
        <p className='sf-ext-card__error' role='alert'>
          {error.message}
          {error.downloadUrl ? (
            <>
              {' '}
              <a href={error.downloadUrl}>{__('Download the zip', 'subtleforms')}</a>
            </>
          ) : null}
        </p>
      ) : null}
    </article>
  );
}
