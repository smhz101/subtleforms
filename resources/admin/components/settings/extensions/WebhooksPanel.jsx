import { useState } from '@wordpress/element';
import { TextControl, SelectControl, Button } from '../../../ui/controls';
import { __ } from '@wordpress/i18n';
import { Card, Field, FieldGrid, SecretField } from '../../../ui/settings';
import ConnectionTest from './ConnectionTest';
import SectionHeader from '../../sectionPanel/SectionHeader';
import { normalizeWebhookUrl } from '../../../utils/webhookUrl';
import { secretUnreadable } from '../../../utils/secretUnreadable';
import ConnectionSteps from '../../integrations/ConnectionSteps';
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
 */
export default function WebhooksPanel({ settings, updateSetting, fieldErrors = {} }) {
  const [testUrl, setTestUrl] = useState('');
  const [testMethod, setTestMethod] = useState('POST');
  const retries = String(settings.ext_webhooks_retries ?? 3);
  // The server sends the mask alone, or (with SubtleForms Pro) the mask plus the last characters.
  const secret = settings.ext_webhooks_signing_secret ?? '';
  const secretMask = secret.startsWith('********') ? secret : '********';

  return (
    <div className='sf-ext-panel'>
      <SectionHeader
        title={__('Webhooks', 'subtleforms')}
        description={__(
          'Send each entry as JSON to any URL. Add a webhook to a form under Form settings > Notifications; the settings below apply to every webhook action.',
          'subtleforms'
        )}
      />

      <div className='sf-ext-panel__body'>
        <div className='sf-settings-field'>
          <ConnectionSteps id='sf-steps-webhooks' title={__('How to send entries to a webhook', 'subtleforms')} {...webhookSteps()} />
        </div>

        <Card title={__('Delivery', 'subtleforms')}>
          <Field
            label={__('Retry failed deliveries', 'subtleforms')}
            help={__(
              'Webhooks are sent in the background, so visitors never wait. When the endpoint is down or answers with an error, SubtleForms tries again with growing gaps. Every attempt is listed in the entry\'s activity log.',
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
            help={__(
              'Used by webhook actions that have HMAC-SHA256 signing on but no secret of their own. The signature is sent in the X-SubtleForms-Signature header as sha256=HMAC of the body.',
              'subtleforms'
            )}
            actions={
              <Button variant='tertiary' onClick={() => updateSetting('ext_webhooks_signing_secret', randomSecret())}>
                {__('Generate', 'subtleforms')}
              </Button>
            }
          />
        </Card>

        <Card title={__('Test an endpoint', 'subtleforms')}>
          <FieldGrid>
            <Field
              label={__('URL', 'subtleforms')}
              help={__(
                'Sends a sample entry to this URL and shows the response. Nothing is saved. The default body contains the form and entry IDs, every answer keyed by field and with its label, and a link to the entry; choose a custom JSON body, method, headers and signing on each webhook action.',
                'subtleforms'
              )}>
              <TextControl
                __nextHasNoMarginBottom
                type='url'
                value={testUrl}
                onChange={setTestUrl}
                onBlur={() => setTestUrl(normalizeWebhookUrl(testUrl))}
                placeholder='https://example.com/webhook'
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
          <div>
            <ConnectionTest
              path='/webhooks/test'
              addonRoute={false}
              label={__('Send test request', 'subtleforms')}
              disabled={!testUrl.trim()}
              getBody={() => ({ url: normalizeWebhookUrl(testUrl), method: testMethod, sign: true })}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
