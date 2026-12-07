import { useState } from '@wordpress/element';
import { TextControl, Button } from '../../ui/controls';
import { Card, Field, FieldGrid, SwitchRow, InlineNotice } from '../../ui/settings';
import './EmailSettings.scss';
import { __, sprintf } from '@wordpress/i18n';
import apiFetch from '@wordpress/api-fetch';
import { useMutation } from '@tanstack/react-query';
import FieldError from './FieldError';
import { bareHost, senderDomainMatches } from './senderDomain';

/**
 * Email / Notification Settings Tab
 *
 * Admin notifications, user confirmation, sender identity.
 *
 * @param {Object}   props
 * @param {Object}   props.settings     - Current settings values
 * @param {Function} props.updateSetting - (key, value) => void
 * @param {Object}   props.fieldErrors  - Per-field validation errors
 */
const err = ( errors ) => ( errors && errors.length ? errors.join( ' ' ) : undefined );

export default function EmailSettings( {
	settings,
	updateSetting,
	fieldErrors = {},
} ) {
	const siteDomain = bareHost( window.subtleformsData?.siteDomain || '' );
	const defaultSender = siteDomain
		? `wordpress@${ siteDomain }`
		: 'wordpress@example.com';

	// Warn when the sender email is on a different domain than the site -
	// that trips SPF/DMARC and is a common cause of missing notifications
	// (Part B20). Empty sender is fine: it resolves to wordpress@<site>.
	const senderEmail = ( settings.sender_email || '' ).trim().toLowerCase();
	const senderDomain = senderEmail
		? senderEmail.split( '@' )[ 1 ] || ''
		: '';
	const domainMismatch = ! senderDomainMatches( senderDomain, siteDomain );

	const [ testResult, setTestResult ] = useState( null ); // { ok, message }
	// Sending a test email is an action, not a read: a mutation, never cached.
	const testEmail = useMutation( {
		mutationFn: () => apiFetch( {
			path: '/subtleforms/v1/onboarding/send-test-email',
			method: 'POST',
		} ),
		retry: false,
	} );
	const sending = testEmail.isPending;

	const sendTestEmail = async () => {
		setTestResult( null );
		try {
			const res = await testEmail.mutateAsync();
			if ( res && res.success === false ) {
				setTestResult( {
					ok: false,
					message:
						res.message ||
						__(
							'Failed to send test email.',
							'subtleforms'
						),
				} );
			} else {
				setTestResult( {
					ok: true,
					message: __(
						'Test email sent to your admin email address.',
						'subtleforms'
					),
				} );
			}
		} catch ( err ) {
			setTestResult( {
				ok: false,
				message:
					err?.message ||
					__(
						'Failed to send test email.',
						'subtleforms'
					),
			} );
		}
	};

	return (
		<>
			<Card title={ __( 'Notifications', 'subtleforms' ) }>
				<div>
					<SwitchRow
						label={ __( 'Admin Notifications', 'subtleforms' ) }
						checked={ settings.admin_notification_enabled }
						onChange={ ( value ) =>
							updateSetting( 'admin_notification_enabled', value )
						}
						help={ __(
							'Turns admin notification emails on or off for every form. Each form still has its own email action.',
							'subtleforms'
						) }
					/>
					<FieldError
						errors={ fieldErrors.admin_notification_enabled }
					/>
				</div>
				<div>
					<SwitchRow
						label={ __( 'User Confirmation Emails', 'subtleforms' ) }
						checked={ settings.user_confirmation_enabled }
						onChange={ ( value ) =>
							updateSetting( 'user_confirmation_enabled', value )
						}
						help={ __(
							'Turns the confirmation email on or off for every form. It stays off until you turn this on.',
							'subtleforms'
						) }
					/>
					<FieldError
						errors={ fieldErrors.user_confirmation_enabled }
					/>
				</div>
			</Card>

			<Card title={ __( 'Sender', 'subtleforms' ) }>
				<FieldGrid>
					<Field
						label={ __( 'Sender Name', 'subtleforms' ) }
						help={ __(
							'Email sender name (leave empty for site name)',
							'subtleforms'
						) }
						error={ err( fieldErrors.sender_name ) }
					>
						<TextControl
							__nextHasNoMarginBottom
							value={ settings.sender_name }
							onChange={ ( value ) =>
								updateSetting( 'sender_name', value )
							}
							placeholder={
								window.subtleformsData?.siteName ||
								__( 'Your Site', 'subtleforms' )
							}
						/>
					</Field>
					<Field
						label={ __( 'Sender Email', 'subtleforms' ) }
						help={ sprintf(
							/* translators: %s: default sender email */
							__(
								'Email sender address (leave empty for %s). Using a domain other than your site domain may cause delivery issues.',
								'subtleforms'
							),
							defaultSender
						) }
						error={ err( fieldErrors.sender_email ) }
					>
						<TextControl
							__nextHasNoMarginBottom
							type="email"
							value={ settings.sender_email }
							onChange={ ( value ) =>
								updateSetting( 'sender_email', value )
							}
							placeholder={ defaultSender }
						/>
					</Field>
				</FieldGrid>
				{ domainMismatch && (
					<InlineNotice status="warning">
						{ sprintf(
							/* translators: 1: sender domain, 2: site domain */
							__(
								'The sender domain (%1$s) does not match your site domain (%2$s). Emails may be rejected or marked as spam. Consider using an address @%2$s or configure SPF/DMARC for your sender domain.',
								'subtleforms'
							),
							senderDomain,
							siteDomain
						) }
					</InlineNotice>
				) }
			</Card>

			<Card title={ __( 'Recipient', 'subtleforms' ) }>
				<FieldGrid>
					<Field
						label={ __( 'Admin Email', 'subtleforms' ) }
						help={ __(
							'Email to receive admin notifications (leave empty for WordPress admin email)',
							'subtleforms'
						) }
						error={ err( fieldErrors.admin_email ) }
					>
						<TextControl
							__nextHasNoMarginBottom
							type="email"
							value={ settings.admin_email }
							onChange={ ( value ) =>
								updateSetting( 'admin_email', value )
							}
							placeholder={
								window.subtleformsData?.adminEmail ||
								'admin@example.com'
							}
						/>
					</Field>
				</FieldGrid>
			</Card>

			<Card title={ __( 'Test', 'subtleforms' ) }>
				<div className="sf-email-test">
					<p className="sf-email-test__help">
						{ __(
							'Sends a message to your admin email address.',
							'subtleforms'
						) }
					</p>
					<Button
						variant="secondary"
						onClick={ sendTestEmail }
						disabled={ sending }
					>
						{ sending
							? __( 'Sending…', 'subtleforms' )
							: __( 'Send test email', 'subtleforms' ) }
					</Button>
				</div>
				{ testResult && (
					<InlineNotice status={ testResult.ok ? 'success' : 'error' }>
						{ testResult.message }
					</InlineNotice>
				) }
			</Card>
		</>
	);
}
