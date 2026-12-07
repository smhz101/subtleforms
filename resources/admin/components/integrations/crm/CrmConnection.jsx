import { useState } from '@wordpress/element';
import { Button, TextControl } from '../../../ui/controls';
import { __, sprintf } from '@wordpress/i18n';
import { Card, InlineNotice } from '../../../ui/settings';
import useConfirm from '../../../ui/modals/useConfirm';
import { StatusBadge } from '../emailMarketing/ServiceConnection';
import GuideCard from '../screen/GuideCard';
import ConnectionSteps from '../ConnectionSteps';
import { announceService } from './api';
import { useConnectService, useDisconnectService, useTestService } from './queries';
import '../emailMarketing/emailMarketing.scss';

const connectedText = (name) => {
  if (!name) {
    return __('Connected.', 'subtleforms');
  }
  /* translators: %s: account name */
  return sprintf(__('Connected to %s.', 'subtleforms'), name);
};

/**
 * The "How to connect <service>" card of a CRM that draws its guide as a card
 * of its own (HubSpot): after the connection, steps open while no key is saved and closed once there is one.
 *
 * @param {Object} props
 * @param {Object} props.state Connection state from the server.
 * @param {Object} props.ui    The same `ui` as CrmConnection ({ stepsTitle, steps, link }).
 */
export function CrmGuide({ service, state, ui = {} }) {
  const guide = typeof ui.steps === 'function' ? ui.steps() : null;
  if (!guide) return null;
  return (
    <GuideCard
      key={String(!!state.has_key)}
      id={`sf-steps-${service}`}
      title={ui.stepsTitle}
      defaultOpen={!state.has_key}
      link={
        ui.link ? (
          <a className='sf-guide__link' href={ui.link.href} target='_blank' rel='noopener noreferrer'>
            {ui.link.label}
            <span className='sf-sr-only'> {__('(opens in a new tab)', 'subtleforms')}</span>
          </a>
        ) : null
      }
      {...guide}
    />
  );
}

/**
 * The connection of one CRM: service key, test and status.
 *
 * The saved key is never shown. A saved key appears as a masked line with
 * its last four characters and a "Change key" button. Disconnect removes the
 * key; the switch and each form's settings stay. Like Email marketing, every
 * action here applies at once, so there is no Save button in the section.
 *
 * @param {Object}   props
 * @param {string}   props.service Service slug.
 * @param {string}   props.label   Service name.
 * @param {Object}   props.state   Connection state from the server.
 * @param {Function} props.onState Called with the new state after every change.
 * @param {Object}   props.ui      { fieldLabel, placeholder, tokenHelp, stepsTitle, steps }. `steps` is a function that returns the props of ConnectionSteps.
 */
export default function CrmConnection({ service, label, state, onState, ui = {} }) {
  const ask = useConfirm();
  const [editing, setEditing] = useState(false);
  const [token, setToken] = useState('');
  const [result, setResult] = useState({ tone: '', text: '' });
  const connectMutation = useConnectService(service);
  const testMutation = useTestService(service);
  const disconnectMutation = useDisconnectService(service);
  const busy = connectMutation.isPending ? 'save' : testMutation.isPending ? 'test' : disconnectMutation.isPending ? 'disconnect' : '';

  const apply = (next) => {
    announceService(service, { status: next.status });
    onState(next);
  };

  const showField = !state.has_key || editing;

  const save = async () => {
    setResult({ tone: '', text: '' });
    try {
      const next = await connectMutation.mutateAsync(token.trim());
      setToken('');
      setEditing(false);
      apply(next);
      setResult({ tone: 'ok', text: connectedText(next.account_name) });
    } catch (e) {
      setResult({ tone: 'error', text: e?.message || __('The connection failed.', 'subtleforms') });
    }
  };

  const test = async () => {
    setResult({ tone: '', text: '' });
    try {
      const res = await testMutation.mutateAsync();
      if (res.state) apply(res.state);
      setResult({ tone: res.ok ? 'ok' : 'error', text: res.message || (res.ok ? __('Connected.', 'subtleforms') : __('The connection failed.', 'subtleforms')) });
    } catch (e) {
      setResult({ tone: 'error', text: e?.message || __('The connection failed.', 'subtleforms') });
    }
  };

  const disconnect = async () => {
    const yes = await ask({
      title: sprintf(
        /* translators: %s: service name */
        __('Disconnect %s?', 'subtleforms'),
        label
      ),
      message: sprintf(
        /* translators: %s: service name */
        __('The saved API key is removed from this site. Forms stop sending contacts to %s until you connect it again.', 'subtleforms'),
        label
      ),
      confirmLabel: __('Disconnect', 'subtleforms'),
      cancelLabel: __('Cancel', 'subtleforms'),
      destructive: true,
    });
    if (!yes) return;
    setResult({ tone: '', text: '' });
    try {
      apply(await disconnectMutation.mutateAsync());
      setEditing(false);
    } catch (e) {
      setResult({ tone: 'error', text: e?.message || __('Could not remove the key.', 'subtleforms') });
    }
  };

  let summary = sprintf(
    /* translators: %s: service name */
    __('Add a %s service key to connect this site to your account.', 'subtleforms'),
    label
  );
  if (state.status === 'connected') {
    summary = connectedText(state.account_name);
  } else if (state.status === 'error') {
    summary =
      state.error ||
      sprintf(
        /* translators: %s: service name */
        __('%s did not accept the saved key. Test the connection or change the key.', 'subtleforms'),
        label
      );
  }

  const titleId = `sf-crm-conn-${service}`;
  const inlineGuide = !ui.guideCard && typeof ui.steps === 'function' ? ui.steps() : null;
  const fieldLabel = ui.fieldLabel || __('Service key', 'subtleforms');
  return (
    <Card title={__('Connection', 'subtleforms')} titleId={titleId} actions={<StatusBadge status={state.status} />}>
      <div className='sf-em-card'>
        {!(result.text && result.tone === 'ok') && <p className='sf-em-card__summary'>{summary}</p>}

        {showField ? (
          <div className='sf-em-card__key'>
            <TextControl
              label={fieldLabel}
              type='password'
              autoComplete='new-password'
              data-1p-ignore='true'
              data-lpignore='true'
              data-bwignore='true'
              data-form-type='other'
              value={token}
              onChange={setToken}
              placeholder={ui.placeholder}
              help={ui.tokenHelp || undefined}
            />
            <div className='sf-em-card__actions'>
              <Button variant='primary' onClick={save} isBusy={busy === 'save'} disabled={!token.trim() || !!busy}>
                {__('Save and connect', 'subtleforms')}
              </Button>
              {state.has_key && (
                <Button
                  variant='tertiary'
                  onClick={() => {
                    setEditing(false);
                    setToken('');
                    setResult({ tone: '', text: '' });
                  }}
                  disabled={!!busy}>
                  {__('Cancel', 'subtleforms')}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className='sf-em-card__key'>
            <p className='sf-em-card__masked'>
              <span className='sf-em-card__masked-label'>{fieldLabel}</span>
              <span
                className='sf-em-card__masked-value'
                aria-label={sprintf(
                  /* translators: %s: last four characters of the saved key */
                  __('Saved key ending in %s', 'subtleforms'),
                  state.last4
                )}>
                {'•'.repeat(16)}
                {state.last4}
              </span>
            </p>
            <div className='sf-em-card__actions'>
              <Button variant='secondary' onClick={test} isBusy={busy === 'test'} disabled={!!busy}>
                {__('Test connection', 'subtleforms')}
              </Button>
              <Button variant='tertiary' onClick={() => setEditing(true)} disabled={!!busy}>
                {__('Change key', 'subtleforms')}
              </Button>
              <Button variant='tertiary' isDestructive onClick={disconnect} disabled={!!busy}>
                {__('Disconnect', 'subtleforms')}
              </Button>
            </div>
          </div>
        )}

        {result.text && (
          <InlineNotice status={result.tone === 'ok' ? 'success' : 'error'}>{result.text}</InlineNotice>
        )}

        {inlineGuide && (
          <ConnectionSteps
            key={String(!!state.has_key)}
            id={`sf-steps-${service}`}
            title={ui.stepsTitle}
            initialOpen={!state.has_key}
            labels
            {...inlineGuide}
          />
        )}
      </div>
    </Card>
  );
}
