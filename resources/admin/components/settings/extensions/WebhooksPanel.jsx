import { useState } from '@wordpress/element';
import { TextControl, SelectControl } from '../../../ui/controls';
import { __ } from '@wordpress/i18n';
import { Card, Field, FieldGrid, SecretField } from '../../../ui/settings';
import ConnectionTest from './ConnectionTest';
import { normalizeWebhookUrl } from '../../../utils/webhookUrl';
import { secretUnreadable } from '../../../utils/secretUnreadable';
import GuideCard from '../../integrations/screen/GuideCard';
import Icon from '../../../ui/Icon';
import { webhookSteps } from './webhookSteps';

const err = (errors) => (errors && errors.length ? errors.join(' ') : undefined);

const RETRIES = [0, 1, 2, 3, 4, 5].map((n) => ({
  value: String(n),
  label:
    n === 0
      ? __('Do not retry', 'subtleforms')
      : [
          __('1 retry (after 1 minute)', 'subtleforms'),
          __('2 retries (1 and 5 minutes)', 'subtleforms'),
          __('3 retries (up to 25 minutes)', 'subtleforms'),
          __('4 retries (up to 2 hours)', 'subtleforms'),
          __('5 retries (up to 10 hours)', 'subtleforms'),
        ][n - 1],
}));

/**
 * Create a random signing secret.
 *
 * @return {string} 40 hex characters.
 */
function randomSecret() {
  const bytes = new Uint8Array(20);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Webhooks Extension Settings Panel
 *
 * Webhooks themselves are form actions (Form settings > Notifications). This panel
 * holds the defaults every webhook action uses and a tool to test an endpoint.
 * The heading above it (back link, icon, title, description) is drawn by the
 * Integrations tab.
 */
export default function WebhooksPanel({ settings, updateSetting, fieldErrors = {} }) {
  const [testUrl, setTestUrl] = useState('');
  const [testMethod, setTestMethod] = useState('POST');
  const retries = String(settings.ext_webhooks_retries ?? 3);
  // The server sends the mask alone, or (with SubtleForms Pro) the mask plus the last characters.
  const secret = settings.ext_webhooks_signing_secret ?? '';
  const secretMask = secret.startsWith('********') ? secret : '********';

  return (
    <>
      <GuideCard id='sf-steps-webhooks' title={__('How to send entries to a webhook', 'subtleforms')} {...webhookSteps()} />

      <Card title={__('Delivery', 'subtleforms')}>
        <Field
          label={__('Retry failed deliveries', 'subtleforms')}
          help={__(
            'Webhooks are sent in the background, so visitors never wait. When the endpoint is down or answers with an error, Subtle Forms tries again with growing gaps. Every attempt is listed in the entry\'s activity log.',
            'subtleforms'
          )}
          error={err(fieldErrors.ext_webhooks_retries)}>
          <SelectControl
            __nextHasNoMarginBottom
            value={retries}
            options={RETRIES}
            onChange={(v) => updateSetting('ext_webhooks_retries', Number(v))}
          />
        </Field>
        <SecretField
          label={__('Default signing secret', 'subtleforms')}
          value={secret}
          mask={secretMask}
          onChange={(v) => updateSetting('ext_webhooks_signing_secret', v)}
          error={err(fieldErrors.ext_webhooks_signing_secret)}
          unreadableMessage={secretUnreadable(settings, 'ext_webhooks_signing_secret', 'signing secret')}
          help={__('Used by webhook actions that have HMAC-SHA256 signing on but no secret of their own.', 'subtleforms')}
          generate={randomSecret}
          generateLabel={__('Generate', 'subtleforms')}
          note={
            <p className='sf-ext-strip'>
              <Icon.Lock size={16} aria-hidden='true' />
              <span>
                {__('Each request carries the header', 'subtleforms')} <code>X-SubtleForms-Signature: sha256=&lt;HMAC of the body&gt;</code>
              </span>
            </p>
          }
        />
      </Card>

      <Card title={__('Test an endpoint', 'subtleforms')}>
        <div className='sf-ext-test'>
          <FieldGrid>
            <Field label={__('URL', 'subtleforms')}>
              <TextControl
                __nextHasNoMarginBottom
                type='url'
                value={testUrl}
                onChange={setTestUrl}
                onBlur={() => setTestUrl(normalizeWebhookUrl(testUrl))}
                placeholder='https://example.com/webhook'
                aria-describedby='sf-webhook-test-help'
              />
            </Field>
            <Field label={__('Method', 'subtleforms')}>
              <SelectControl
                __nextHasNoMarginBottom
                value={testMethod}
                options={['POST', 'PUT', 'PATCH'].map((m) => ({ label: m, value: m }))}
                onChange={setTestMethod}
              />
            </Field>
          </FieldGrid>
          <p id='sf-webhook-test-help' className='sf-field__note sf-field__help'>
            {__(
              'Sends a sample entry to this URL and shows the response. Nothing is saved. The default body contains the form and entry IDs, every answer keyed by field and with its label, and a link to the entry; choose a custom JSON body, method, headers and signing on each webhook action.',
              'subtleforms'
            )}
          </p>
          <ConnectionTest
            path='/webhooks/test'
            addonRoute={false}
            label={__('Send test request', 'subtleforms')}
            disabled={!testUrl.trim()}
            getBody={() => ({ url: normalizeWebhookUrl(testUrl), method: testMethod, sign: true })}
          />
        </div>
      </Card>
    </>
  );
}
