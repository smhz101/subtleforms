import { useEffect, useState } from '@wordpress/element';
import { Button, TextControl, TextareaControl, SelectControl } from '../../ui/controls';
import {
	Card,
	Field,
	FieldGrid,
	SwitchRow,
	AdvancedCard,
	DangerZone,
	InlineNotice,
	SecretField,
	SegmentedChoice,
} from '../../ui/settings';
import { __ } from '@wordpress/i18n';
import { apiClient } from '../../data/apiClient';
import { secretUnreadable } from '../../utils/secretUnreadable';

/** Turn the textarea (one address or range per line, or commas) into a list. */
export function parseProxyList( text ) {
	return String( text || '' )
		.split( /[\s,]+/ )
		.map( ( item ) => item.trim() )
		.filter( Boolean );
}

/**
 * Said once when this page came through Cloudflare and the setting below is
 * off. SubtleForms already reads the visitor address from Cloudflare then, so
 * rate limits count visitors one by one; the setting makes that fixed.
 * The server decides whether it shows (subtleformsAdmin.cloudflareNotice) and
 * remembers a dismissal for the user.
 *
 * @param {Object} props
 * @param {Object} props.settings Current settings values.
 */
export function CloudflareNotice( { settings } ) {
	const [ hidden, setHidden ] = useState( false );
	const detected = !! window.subtleformsAdmin?.cloudflareNotice;
	if ( ! detected || hidden || settings.trust_cloudflare ) {
		return null;
	}

	const dismiss = () => {
		setHidden( true );
		apiClient.post( '/cloudflare-notice/dismiss', {} ).catch( () => {
			// Hidden for this page view either way.
		} );
	};
	const showSetting = () => {
		const toggle = document.querySelector( '#sf-trust-cloudflare input' );
		if ( ! toggle ) {
			return;
		}
		// The setting lives in the Advanced card, closed until opened.
		const card = toggle.closest( '.sf-card--advanced' );
		const opener = card?.querySelector( '.sf-card__toggle[aria-expanded="false"]' );
		if ( opener ) {
			opener.click();
		}
		window.requestAnimationFrame( () => {
			toggle.scrollIntoView?.( { block: 'center' } );
			toggle.focus();
		} );
	};

	return (
		<InlineNotice
			status="info"
			className="sf-cloudflare-notice"
			actions={ (
				<>
					<Button variant="secondary" onClick={ showSetting }>
						{ __( 'Show the setting', 'subtleforms' ) }
					</Button>
					<Button variant="tertiary" onClick={ dismiss }>
						{ __( 'Dismiss', 'subtleforms' ) }
					</Button>
				</>
			) }
		>
			{ __(
				'This site is behind Cloudflare. Subtle Forms reads each visitor address from Cloudflare, so rate limits and spam checks count visitors one by one. Turn on "Site is behind Cloudflare" below to make this a fixed setting.',
				'subtleforms'
			) }
		</InlineNotice>
	);
}

const err = ( errors ) => ( errors && errors.length ? errors.join( ' ' ) : undefined );

const getProviders = () => [
	{ value: 'recaptcha', label: __( 'Google reCAPTCHA', 'subtleforms' ), enabled: 'captcha_recaptcha_enabled' },
	{ value: 'hcaptcha', label: __( 'hCaptcha', 'subtleforms' ), enabled: 'captcha_hcaptcha_enabled' },
	{ value: 'turnstile', label: __( 'Cloudflare Turnstile', 'subtleforms' ), enabled: 'captcha_turnstile_enabled' },
];

/** The provider fields, one block. Keys and rules are the stored ones. */
function ProviderBlock( { provider, settings, updateSetting, fieldErrors } ) {
	const k = ( name ) => `captcha_${ provider }_${ name }`;
	const enableLabel = {
		recaptcha: __( 'Enable reCAPTCHA', 'subtleforms' ),
		hcaptcha: __( 'Enable hCaptcha', 'subtleforms' ),
		turnstile: __( 'Enable Turnstile', 'subtleforms' ),
	}[ provider ];
	const enableHelp = {
		recaptcha: __( 'Allow forms to use Google reCAPTCHA', 'subtleforms' ),
		hcaptcha: __( 'Allow forms to use hCaptcha', 'subtleforms' ),
		turnstile: __( 'Allow forms to use Cloudflare Turnstile', 'subtleforms' ),
	}[ provider ];
	const keysHelp = {
		recaptcha: __( 'Get your keys from https://www.google.com/recaptcha/admin', 'subtleforms' ),
		hcaptcha: __( 'Get your keys from https://dashboard.hcaptcha.com/', 'subtleforms' ),
		turnstile: __( 'Get your keys from https://dash.cloudflare.com/?to=/:account/turnstile', 'subtleforms' ),
	}[ provider ];

	return (
		<>
			<div>
				<SwitchRow
					label={ enableLabel }
					checked={ settings[ k( 'enabled' ) ] ?? false }
					onChange={ ( value ) => updateSetting( k( 'enabled' ), value ) }
					help={ enableHelp }
				/>
				{ err( fieldErrors[ k( 'enabled' ) ] ) && (
					<p className="sf-field__note sf-field__error">{ err( fieldErrors[ k( 'enabled' ) ] ) }</p>
				) }
			</div>
			{ settings[ k( 'enabled' ) ] && (
				<FieldGrid>
					{ provider === 'recaptcha' && (
						<Field label={ __( 'reCAPTCHA Version', 'subtleforms' ) } error={ err( fieldErrors.captcha_recaptcha_version ) }>
							<SelectControl
								__nextHasNoMarginBottom
								value={ settings.captcha_recaptcha_version ?? 'v2' }
								onChange={ ( value ) => updateSetting( 'captcha_recaptcha_version', value ) }
								options={ [
									{ label: 'v2 (Checkbox)', value: 'v2' },
									{ label: 'v3 (Invisible)', value: 'v3' },
								] }
							/>
						</Field>
					) }
					<Field label={ __( 'Site Key', 'subtleforms' ) } help={ keysHelp } error={ err( fieldErrors[ k( 'site_key' ) ] ) }>
						<TextControl
							__nextHasNoMarginBottom
							value={ settings[ k( 'site_key' ) ] ?? '' }
							onChange={ ( value ) => updateSetting( k( 'site_key' ), value ) }
						/>
					</Field>
					<SecretField
						label={ __( 'Secret Key', 'subtleforms' ) }
						value={ settings[ k( 'secret_key' ) ] ?? '' }
						onChange={ ( value ) => updateSetting( k( 'secret_key' ), value ) }
						error={ err( fieldErrors[ k( 'secret_key' ) ] ) }
						unreadableMessage={ secretUnreadable( settings, k( 'secret_key' ) ) }
						removeMessage={ __( 'Forms using this provider stop working until you add a key again.', 'subtleforms' ) }
					/>
				</FieldGrid>
			) }
		</>
	);
}

/**
 * Visitor IP behind a proxy: the proxies whose forwarding headers are believed.
 */
function ProxySettings( { settings, updateSetting, fieldErrors } ) {
	const list = Array.isArray( settings.trusted_proxy_cidrs )
		? settings.trusted_proxy_cidrs
		: parseProxyList( settings.trusted_proxy_cidrs );
	const [ text, setText ] = useState( list.join( '\n' ) );

	// Follow a reset or a reload, but never rewrite what the person is typing.
	useEffect( () => {
		if ( parseProxyList( text ).join( ' ' ) !== list.join( ' ' ) ) {
			setText( list.join( '\n' ) );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ list.join( ' ' ) ] );

	return (
		<div className="sf-card__subsection">
			<h4 className="sf-card__subtitle">{ __( 'Visitor IP behind a proxy', 'subtleforms' ) }</h4>
			<div id="sf-trust-cloudflare">
				<SwitchRow
					label={ __( 'Site is behind Cloudflare', 'subtleforms' ) }
					checked={ !! settings.trust_cloudflare }
					onChange={ ( value ) => updateSetting( 'trust_cloudflare', value ) }
					help={ __(
						'Read the visitor address from Cloudflare when the request really comes from Cloudflare. Subtle Forms also does this by itself for a request it sees coming from Cloudflare. Leave this off if the site is not behind Cloudflare.',
						'subtleforms'
					) }
				/>
			</div>
			{ err( fieldErrors.trust_cloudflare ) && (
				<p className="sf-field__note sf-field__error">{ err( fieldErrors.trust_cloudflare ) }</p>
			) }
			<FieldGrid>
				<Field
					label={ __( 'Trusted proxy addresses', 'subtleforms' ) }
					help={ __(
						'One IP address or range (such as 10.0.0.0/8) per line. Only requests from these addresses may say who the visitor is. Leave empty unless a load balancer or reverse proxy sits in front of the site.',
						'subtleforms'
					) }
					error={ err( fieldErrors.trusted_proxy_cidrs ) }
				>
					<TextareaControl
						__nextHasNoMarginBottom
						value={ text }
						rows={ 3 }
						onChange={ ( value ) => {
							setText( value );
							updateSetting( 'trusted_proxy_cidrs', parseProxyList( value ) );
						} }
					/>
				</Field>
			</FieldGrid>
		</div>
	);
}

/**
 * Security and privacy tab
 *
 * Spam protection, CAPTCHA providers, privacy/GDPR, advanced, danger zone.
 *
 * @param {Object}   props
 * @param {Object}   props.settings      - Current settings values
 * @param {Function} props.updateSetting  - (key, value) => void
 * @param {Function} props.resetSettings  - Reset all settings to defaults
 * @param {boolean}  props.saving         - Whether a save/reset is in progress
 * @param {Object}   props.fieldErrors    - Per-field validation errors
 */
export default function AdvancedSettings( {
	settings,
	updateSetting,
	resetSettings,
	saving,
	fieldErrors = {},
} ) {
	// Which provider block shows. A view only, never stored: it starts on the first one that is on.
	const [ provider, setProvider ] = useState(
		() => getProviders().find( ( p ) => settings[ p.enabled ] )?.value ?? 'recaptcha'
	);
	const switchError = ( key ) =>
		err( fieldErrors[ key ] ) && <p className="sf-field__note sf-field__error">{ err( fieldErrors[ key ] ) }</p>;

	return (
		<>
			<CloudflareNotice settings={ settings } />

			<Card title={ __( 'Spam protection', 'subtleforms' ) }>
				<div>
					<SwitchRow
						label={ __( 'Hidden trap field on new forms', 'subtleforms' ) }
						checked={ settings.enable_honeypot ?? true }
						onChange={ ( value ) => updateSetting( 'enable_honeypot', value ) }
						help={ __(
							'New forms start with a field that visitors never see and robots fill in. Each form can change this under Form settings, Spam protection.',
							'subtleforms'
						) }
					/>
					{ switchError( 'enable_honeypot' ) }
				</div>
				<FieldGrid>
					<Field
						label={ __( 'Too-fast check (seconds)', 'subtleforms' ) }
						help={ __(
							'Anything sent sooner than this after the form loaded is dropped quietly. 0 turns the check off for new forms and for forms that have no setting of their own.',
							'subtleforms'
						) }
						error={ err( fieldErrors.min_submission_time ) }
					>
						<TextControl
							__nextHasNoMarginBottom
							type="number"
							value={ String( settings.min_submission_time ?? 3 ) }
							onChange={ ( value ) => updateSetting( 'min_submission_time', parseInt( value ) ) }
							min="0"
							max="60"
						/>
					</Field>
				</FieldGrid>
			</Card>

			<Card title={ __( 'CAPTCHA', 'subtleforms' ) }>
				<div>
					<SwitchRow
						label={ __( 'Enable CAPTCHA', 'subtleforms' ) }
						checked={ settings.captcha_enabled ?? false }
						onChange={ ( value ) => updateSetting( 'captcha_enabled', value ) }
						help={ __(
							'Require CAPTCHA verification on forms to prevent spam and bot submissions',
							'subtleforms'
						) }
					/>
					{ switchError( 'captcha_enabled' ) }
				</div>
				{ settings.captcha_enabled && (
					<>
						<SegmentedChoice
							label={ __( 'Provider', 'subtleforms' ) }
							value={ provider }
							options={ getProviders().map( ( { value, label } ) => ( { value, label } ) ) }
							onChange={ setProvider }
						/>
						<ProviderBlock
							key={ provider }
							provider={ provider }
							settings={ settings }
							updateSetting={ updateSetting }
							fieldErrors={ fieldErrors }
						/>
					</>
				) }
			</Card>

			<Card title={ __( 'Privacy & GDPR', 'subtleforms' ) }>
				<FieldGrid>
					<Field
						label={ __( 'Data Retention Period (days)', 'subtleforms' ) }
						help={ __(
							'Automatically delete submissions older than this many days. Set to 0 to keep submissions forever. Recommended: 365-730 days for GDPR compliance.',
							'subtleforms'
						) }
						error={ err( fieldErrors.data_retention_days ) }
					>
						<TextControl
							__nextHasNoMarginBottom
							type="number"
							value={ String( settings.data_retention_days ?? 0 ) }
							onChange={ ( value ) => updateSetting( 'data_retention_days', parseInt( value ) ) }
							min="0"
							max="3650"
						/>
					</Field>
				</FieldGrid>
				<div>
					<SwitchRow
						label={ __( 'Empty the Trash automatically', 'subtleforms' ) }
						checked={ !! settings.entries_trash_auto_empty }
						onChange={ ( value ) => updateSetting( 'entries_trash_auto_empty', !! value ) }
						help={ __( 'Off: entries stay in the Trash until you delete them.', 'subtleforms' ) }
					/>
					{ switchError( 'entries_trash_auto_empty' ) }
				</div>
				{ !! settings.entries_trash_auto_empty && (
					<FieldGrid>
						<Field
							label={ __( 'Delete from the Trash after (days)', 'subtleforms' ) }
							help={ __(
								'Entries are deleted for good after this many days in the Trash, with their uploaded files.',
								'subtleforms'
							) }
							error={ err( fieldErrors.entries_trash_days ) }
						>
							<TextControl
								__nextHasNoMarginBottom
								type="number"
								value={ String( settings.entries_trash_days ?? 30 ) }
								onChange={ ( value ) => updateSetting( 'entries_trash_days', parseInt( value ) ) }
								min="1"
								max="365"
							/>
						</Field>
					</FieldGrid>
				) }
				<div>
					<SwitchRow
						label={ __( 'Keep my data when the plugin is deleted', 'subtleforms' ) }
						checked={ !! settings.keep_data_on_uninstall }
						onChange={ ( value ) => updateSetting( 'keep_data_on_uninstall', !! value ) }
						help={ __(
							'When this is on, deleting Subtle Forms from the Plugins screen leaves its forms, entries, settings and uploaded files in place, so reinstalling brings them back. When it is off, deleting removes them for good. Data that other plugins store is never removed.',
							'subtleforms'
						) }
					/>
					{ switchError( 'keep_data_on_uninstall' ) }
				</div>
				<InlineNotice status="info">
					{ __(
						'Note: Submissions can also be exported or erased via WordPress Privacy Tools (Tools → Export/Erase Personal Data).',
						'subtleforms'
					) }
				</InlineNotice>
			</Card>

			<AdvancedCard>
				<ProxySettings settings={ settings } updateSetting={ updateSetting } fieldErrors={ fieldErrors } />
				<div className="sf-card__subsection">
					<h4 className="sf-card__subtitle">{ __( 'Debug', 'subtleforms' ) }</h4>
					<SwitchRow
						label={ __( 'Debug Mode', 'subtleforms' ) }
						checked={ !! settings.debug_mode }
						onChange={ ( value ) => updateSetting( 'debug_mode', value ) }
						help={ __( 'Enable detailed logging for troubleshooting', 'subtleforms' ) }
					/>
					{ switchError( 'debug_mode' ) }
				</div>
			</AdvancedCard>

			<DangerZone>
				<p className="sf-card__description">
					{ __(
						'Resetting will restore all settings to their default values. This action cannot be undone.',
						'subtleforms'
					) }
				</p>
				<div>
					<Button variant="secondary" isDestructive onClick={ resetSettings } disabled={ saving }>
						{ __( 'Reset All Settings', 'subtleforms' ) }
					</Button>
				</div>
			</DangerZone>
		</>
	);
}
