<?php

namespace SubtleForms\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Settings Manager
 *
 * Handles plugin settings storage, retrieval, and validation.
 */
class Settings {

	/**
	 * Option name in wp_options table
	 */
	const OPTION_NAME = 'subtleforms_settings';

	/**
	 * User meta key for one admin's submissions inbox choices.
	 */
	const INBOX_META = 'subtleforms_submissions_view';

	/**
	 * Allowed list densities.
	 */
	const INBOX_DENSITY = array( 'comfortable', 'default', 'compact' );

	/**
	 * Allowed reading panes. Right of the list is the site default.
	 */
	const INBOX_PANE = array( 'right', 'below', 'off' );

	/**
	 * Default settings
	 */
	const DEFAULTS = array(
		// General
		'default_form_status'        => 'draft',
		'autosave_enabled'           => true,
		'autosave_interval'          => 3,
		// Accepted and returned, but not used.
		'delete_behavior'            => 'soft',
		'submissions_density'        => 'default',
		'submissions_reading_pane'   => 'right',

		// Frontend
		'success_message'            => 'Thank you! Your submission has been received.',
		'error_message'              => 'An error occurred. Please try again.',
		'redirect_after_submit'      => '',
		'submission_limit_enabled'   => false,
		'submission_limit'           => 1,

		// Email / Notifications
		'admin_notification_enabled' => true,
		'user_confirmation_enabled'  => false,
		'sender_name'                => '',
		'sender_email'               => '',
		'admin_email'                => '',

		// Advanced
		'debug_mode'                 => false,

		// Spam Protection
		'enable_honeypot'            => true,
		'min_submission_time'        => 3,

		// Visitor IP (proxies). Forwarding headers are believed only from these.
		'trusted_proxy_cidrs'        => array(),
		'trust_cloudflare'           => false,

		// CAPTCHA
		'captcha_enabled'            => false,
		'captcha_provider'           => '', // Deprecated: kept for backwards compatibility
		'captcha_recaptcha_enabled'  => false,
		'captcha_recaptcha_site_key' => '',
		'captcha_recaptcha_secret_key' => '',
		'captcha_recaptcha_version'  => 'v2',
		'captcha_hcaptcha_enabled'   => false,
		'captcha_hcaptcha_site_key'  => '',
		'captcha_hcaptcha_secret_key' => '',
		'captcha_turnstile_enabled'  => false,
		'captcha_turnstile_site_key' => '',
		'captcha_turnstile_secret_key' => '',

		// Privacy & GDPR
		'data_retention_days'        => 0, // 0 = keep forever
		'entries_trash_auto_empty'   => false, // Empty the entries Trash by itself.
		'entries_trash_days'         => 30, // Days before that, when it is on.
		'keep_data_on_uninstall'     => false, // Keep forms, entries and settings when the plugin is deleted (2.8.0).

		// ── Extensions ───────────────────────────────────────────────────────

		// Webhooks
		'ext_webhooks_enabled'              => false,
		'ext_webhooks_signing_secret'       => '',
		'ext_webhooks_events'               => array( 'submission.created' ),
		'ext_webhooks_retries'              => 3,
	);

	/**
	 * Validation rules for settings
	 */
	const VALIDATION_RULES = array(
		'default_form_status'        => array( 'draft', 'published' ),
		'autosave_enabled'           => 'boolean',
		'autosave_interval'          => array(
			'integer',
			'min' => 1,
			'max' => 60,
		),
		'delete_behavior'            => array( 'soft', 'hard' ),
		'submissions_density'        => array( 'comfortable', 'default', 'compact' ),
		'submissions_reading_pane'   => array( 'right', 'below', 'off' ),
		'success_message'            => array(
			'string',
			'max' => 500,
		),
		'error_message'              => array(
			'string',
			'max' => 500,
		),
		'redirect_after_submit'      => array(
			'string',
			'max' => 500,
		),
		'submission_limit_enabled'   => 'boolean',
		'submission_limit'           => array(
			'integer',
			'min' => 1,
			'max' => 100,
		),
		'admin_notification_enabled' => 'boolean',
		'user_confirmation_enabled'  => 'boolean',
		'sender_name'                => array(
			'string',
			'max' => 100,
		),
		'sender_email'               => 'email',
		'admin_email'                => 'email',
		'debug_mode'                 => 'boolean',
		'captcha_enabled'            => 'boolean',
		'captcha_provider'           => array( '', 'recaptcha', 'hcaptcha', 'turnstile' ), // Deprecated
		'captcha_recaptcha_enabled'  => 'boolean',
		'captcha_recaptcha_site_key' => array(
			'string',
			'max' => 200,
		),
		'captcha_recaptcha_secret_key' => array(
			'string',
			'max' => 200,
		),
		'captcha_recaptcha_version'  => array( 'v2', 'v3' ),
		'captcha_hcaptcha_enabled'   => 'boolean',
		'captcha_hcaptcha_site_key'  => array(
			'string',
			'max' => 200,
		),
		'captcha_hcaptcha_secret_key' => array(
			'string',
			'max' => 200,
		),
		'captcha_turnstile_enabled'  => 'boolean',
		'captcha_turnstile_site_key' => array(
			'string',
			'max' => 200,
		),
		'captcha_turnstile_secret_key' => array(
			'string',
			'max' => 200,
		),
		'enable_honeypot'            => 'boolean',
		'min_submission_time'        => array(
			'integer',
			'min' => 0,
			'max' => 60,
		),
		'trusted_proxy_cidrs'        => 'cidr_list',
		'trust_cloudflare'           => 'boolean',
		'data_retention_days'        => array(
			'integer',
			'min' => 0,
			'max' => 3650,
		),
		'entries_trash_auto_empty'   => 'boolean',
		'entries_trash_days'         => array(
			'integer',
			'min' => 1,
			'max' => 365,
		),
		'keep_data_on_uninstall'     => 'boolean',

		// Extensions
		'ext_webhooks_enabled'              => 'boolean',
		'ext_webhooks_signing_secret'       => array( 'string', 'max' => 200 ),
		'ext_webhooks_events'               => 'array',
		'ext_webhooks_retries'              => array( 'integer', 'min' => 0, 'max' => 5 ),
	);

	/**
	 * Get all settings
	 *
	 * @return array
	 */
	public function getAll() {
		$settings = get_option( self::OPTION_NAME, array() );
		$settings = wp_parse_args( $settings, self::DEFAULTS );

		$settings['entries_trash_auto_empty'] = $this->emptiesTrashAutomatically();
		return $settings;
	}

	/**
	 * Whether the entries Trash is emptied by itself.
	 *
	 * The saved choice wins. Without one it is on only when a period other
	 * than 30 days was saved, as somebody then chose it.
	 *
	 * @return bool
	 */
	public function emptiesTrashAutomatically(): bool {
		$saved = get_option( self::OPTION_NAME, array() );
		$saved = is_array( $saved ) ? $saved : array();
		if ( array_key_exists( 'entries_trash_auto_empty', $saved ) ) {
			return (bool) $saved['entries_trash_auto_empty'];
		}
		return isset( $saved['entries_trash_days'] ) && 30 !== (int) $saved['entries_trash_days'];
	}

	/**
	 * Get a specific setting
	 *
	 * @param string $key Setting key
	 * @param mixed  $default Default value if not found
	 * @return mixed
	 */
	public function get( $key, $default = null ) {
		$settings = $this->getAll();

		if ( isset( $settings[ $key ] ) ) {
			return $settings[ $key ];
		}

		return $default !== null ? $default : ( self::DEFAULTS[ $key ] ?? null );
	}

	/**
	 * Update settings
	 *
	 * @param array $newSettings New settings to merge
	 * @return bool
	 */
	public function update( $newSettings ) {
		$currentSettings = $this->getAll();
		$mergedSettings  = array_merge( $currentSettings, $newSettings );

		// Validate settings
		$validatedSettings = $this->validate( $mergedSettings );

		// Keep what an add-on stored here before: a value this plugin has no
		// rule for (for example form analytics options that
		// older versions kept here) must not be lost by saving another
		// setting. New keys without a rule are still refused.
		foreach ( $currentSettings as $key => $value ) {
			if ( ! isset( self::VALIDATION_RULES[ $key ] ) && ! array_key_exists( $key, self::DEFAULTS ) && ! array_key_exists( $key, $validatedSettings ) ) {
				$validatedSettings[ $key ] = $value;
			}
		}

		return update_option( self::OPTION_NAME, $validatedSettings );
	}

	/**
	 * Reset settings to defaults
	 *
	 * @return bool
	 */
	public function reset() {
		return update_option( self::OPTION_NAME, self::DEFAULTS );
	}

	/**
	 * Validate settings
	 *
	 * @param array $settings Settings to validate
	 * @return array Validated settings
	 * @throws \InvalidArgumentException If validation fails
	 */
	public function validate( $settings ) {
		$validated = array();

		foreach ( $settings as $key => $value ) {
			if ( ! isset( self::VALIDATION_RULES[ $key ] ) ) {
				continue;
			}

			$rule = self::VALIDATION_RULES[ $key ];

			// Handle type validation
			if ( is_string( $rule ) ) {
				$validated[ $key ] = $this->validateType( $key, $value, $rule );
				continue;
			}

			// Handle complex validation rules with type and constraints
			if ( is_array( $rule ) && isset( $rule[0] ) && ( isset( $rule['min'] ) || isset( $rule['max'] ) ) ) {
				$validated[ $key ] = $this->validateWithRules( $key, $value, $rule );
				continue;
			}

			// Handle array of allowed values (enum)
			if ( is_array( $rule ) && isset( $rule[0] ) ) {
				if ( ! in_array( $value, $rule, true ) ) {
					throw new \InvalidArgumentException( "Invalid value for {$key}" ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
				}
				$validated[ $key ] = $value;
				continue;
			}
		}

		return $validated;
	}

	/**
	 * Validate by type
	 *
	 * @param string $key Setting key
	 * @param mixed  $value Value to validate
	 * @param string $type Type to validate against
	 * @return mixed Validated value
	 * @throws \InvalidArgumentException If validation fails
	 */
	private function validateType( $key, $value, $type ) {
		switch ( $type ) {
			case 'boolean':
				// Handle various boolean representations
				if ( is_bool( $value ) ) {
					return $value;
				}
				if ( is_string( $value ) ) {
					return filter_var( $value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE ) ?? false;
				}
				return (bool) $value;

			case 'integer':
				if ( ! is_numeric( $value ) ) {
					throw new \InvalidArgumentException( "{$key} must be an integer" ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
				}
				return (int) $value;

			case 'string':
				return sanitize_text_field( $value );

			case 'cidr_list':
				// Proxy addresses or CIDR ranges, as a list or one per line.
				$list = \SubtleForms\Security\ClientIp::parse_list( $value );
				foreach ( $list as $entry ) {
					if ( ! \SubtleForms\Security\ClientIp::valid_range( $entry ) ) {
						throw new \InvalidArgumentException( "{$key} has an invalid address or range: " . sanitize_text_field( $entry ) ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
					}
				}
				return array_values( array_unique( $list ) );

			case 'email':
				if ( ! empty( $value ) && ! is_email( $value ) ) {
					throw new \InvalidArgumentException( "{$key} must be a valid email" ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
				}
				return sanitize_email( $value );

			default:
				return $value;
		}
	}

	/**
	 * Validate with complex rules
	 *
	 * @param string $key Setting key
	 * @param mixed  $value Value to validate
	 * @param array  $rules Validation rules
	 * @return mixed Validated value
	 * @throws \InvalidArgumentException If validation fails
	 */
	private function validateWithRules( $key, $value, $rules ) {
		$type      = $rules[0] ?? 'string';
		$validated = $this->validateType( $key, $value, $type );

		// Check min value
		if ( isset( $rules['min'] ) && $validated < $rules['min'] ) {
			throw new \InvalidArgumentException( "{$key} must be at least {$rules['min']}" ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
		}

		// Check max value
		if ( isset( $rules['max'] ) ) {
			if ( $type === 'string' && strlen( $validated ) > $rules['max'] ) {
				throw new \InvalidArgumentException( "{$key} must be at most {$rules['max']} characters" ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
			}
			if ( $type === 'integer' && $validated > $rules['max'] ) {
				throw new \InvalidArgumentException( "{$key} must be at most {$rules['max']}" ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped
			}
		}

		return $validated;
	}

	/**
	 * Get sender email with fallback to the WordPress default sender.
	 *
	 * Defaults to wordpress@<site domain>, matching WordPress' own default
	 * From: address. Using the site domain (rather than the admin's personal
	 * email) keeps the sender on the same domain as the site, which avoids
	 * SPF/DMARC rejection and deliverability issues (Part B20).
	 *
	 * @return string
	 */
	public function getSenderEmail() {
		$email = $this->get( 'sender_email' );
		if ( ! empty( $email ) ) {
			return $email;
		}

		$domain = $this->get_site_domain();
		return 'wordpress@' . $domain;
	}

	/**
	 * Get the site domain (host without scheme/path), lowercased.
	 *
	 * Falls back to the hostname parsed from the WordPress site URL, then to
	 * the server HTTP_HOST, and finally to 'localhost' for CLI/test contexts.
	 *
	 * @return string
	 */
	protected function get_site_domain() {
		$url = home_url();
		$host = wp_parse_url( $url, PHP_URL_HOST );
		if ( empty( $host ) ) {
			// phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotValidated, WordPress.Security.NonceVerification.Recommended -- Read-only fallback.
			$host = isset( $_SERVER['HTTP_HOST'] ) ? sanitize_text_field( wp_unslash( $_SERVER['HTTP_HOST'] ) ) : '';
		}
		if ( empty( $host ) ) {
			$host = 'localhost';
		}
		return strtolower( $host );
	}

	/**
	 * Get sender name with fallback to site name
	 *
	 * @return string
	 */
	public function getSenderName() {
		$name = $this->get( 'sender_name' );
		return ! empty( $name ) ? $name : get_option( 'blogname' );
	}

	/**
	 * Get admin email with fallback to WordPress admin email
	 *
	 * @return string
	 */
	public function getAdminEmail() {
		$email = $this->get( 'admin_email' );
		return ! empty( $email ) ? $email : get_option( 'admin_email' );
	}

	/**
	 * Keep a submissions-inbox choice inside its allowed set.
	 *
	 * @param string $key   density|reading_pane.
	 * @param mixed  $value Raw value.
	 * @return string
	 */
	public static function inboxChoice( $key, $value ) {
		$allowed  = 'density' === $key ? self::INBOX_DENSITY : self::INBOX_PANE;
		$fallback = 'density' === $key ? 'default' : 'right';

		return is_string( $value ) && in_array( $value, $allowed, true ) ? $value : $fallback;
	}

	/**
	 * The inbox an admin should see.
	 *
	 * A saved user-meta choice wins. Otherwise the site settings apply.
	 *
	 * @param int $user_id Admin user id.
	 * @return array{density: string, reading_pane: string, personal: bool, site: array}
	 */
	public function resolvedInboxView( $user_id ) {
		$site = array(
			'density'       => self::inboxChoice( 'density', $this->get( 'submissions_density' ) ),
			'reading_pane'  => self::inboxChoice( 'reading_pane', $this->get( 'submissions_reading_pane' ) ),
		);

		$stored   = $user_id > 0 ? get_user_meta( (int) $user_id, self::INBOX_META, true ) : array();
		$personal = is_array( $stored ) && isset( $stored['density'], $stored['reading_pane'] );
		$view     = $personal
			? array(
				'density'      => self::inboxChoice( 'density', $stored['density'] ),
				'reading_pane' => self::inboxChoice( 'reading_pane', $stored['reading_pane'] ),
			)
			: $site;

		return array(
			'density'      => $view['density'],
			'reading_pane' => $view['reading_pane'],
			'personal'     => $personal,
			'site'         => $site,
		);
	}

	/**
	 * New installs start with the submitter confirmation email on: an
	 * auto-reply only exists when the owner adds one. Existing sites keep
	 * whatever they have, and the class default stays off.
	 *
	 * @param bool $fresh From SpamDefaults::isFreshInstall(), read before activation.
	 */
	public static function afterActivate( bool $fresh ): void {
		if ( ! $fresh ) {
			return;
		}
		$settings = get_option( self::OPTION_NAME, array() );
		$settings = is_array( $settings ) ? $settings : array();
		if ( ! array_key_exists( 'user_confirmation_enabled', $settings ) ) {
			$settings['user_confirmation_enabled'] = true;
			update_option( self::OPTION_NAME, $settings );
		}
	}

	/**
	 * Drop stored AI assistant keys. Nothing in the plugin reads them, and
	 * saving one used to fail the whole settings form.
	 */
	public static function remove_ai_options(): void {
		$stored = get_option( self::OPTION_NAME, array() );
		if ( is_array( $stored ) ) {
			$clean = array();
			foreach ( $stored as $key => $value ) {
				if ( is_string( $key ) && str_starts_with( $key, 'ai_' ) ) {
					continue;
				}
				$clean[ $key ] = $value;
			}
			if ( $clean !== $stored ) {
				update_option( self::OPTION_NAME, $clean );
			}
		}

		global $wpdb;
		if ( is_object( $wpdb ) && isset( $wpdb->options ) && method_exists( $wpdb, 'prepare' ) ) {
			$like = $wpdb->esc_like( 'subtleforms_ai_' ) . '%';
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
			$wpdb->query( $wpdb->prepare( "DELETE FROM {$wpdb->options} WHERE option_name LIKE %s", $like ) );
		}
	}
}
