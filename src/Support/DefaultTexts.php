<?php
/**
 * Default texts that get saved into a form or the settings.
 *
 * The English default is stored when a form is created or settings are saved,
 * so a later change of language never reached it. This is the one list: each
 * key has its English default and its translated one. Use translated() when
 * creating a form, and render() when showing or sending a stored value: a
 * value that is still exactly the English default is shown translated, an
 * edited one is left as typed. Stored data is never migrated.
 *
 * @package SubtleForms
 * @since 2.13.0
 */

declare(strict_types=1);

namespace SubtleForms\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class DefaultTexts {

	/**
	 * Key to English default.
	 */
	public const ENGLISH = array(
		'success_message'    => Settings::DEFAULTS['success_message'],
		'error_message'      => Settings::DEFAULTS['error_message'],
		'email_subject'      => 'New entry: {form_title}',
		'email_subject_blank' => 'Form submission',
	);

	/**
	 * The English default of a key ('' for an unknown key).
	 *
	 * @param string $key Key.
	 */
	public static function english( string $key ): string {
		return self::ENGLISH[ $key ] ?? '';
	}

	/**
	 * The default of a key in the current locale.
	 *
	 * @param string $key Key.
	 */
	public static function translated( string $key ): string {
		switch ( $key ) {
			case 'success_message':
				return __( 'Thank you! Your submission has been received.', 'subtleforms' );
			case 'error_message':
				return __( 'An error occurred. Please try again.', 'subtleforms' );
			case 'email_subject':
				return __( 'New entry: {form_title}', 'subtleforms' );
			case 'email_subject_blank':
				return __( 'Form submission', 'subtleforms' );
		}
		return '';
	}

	/**
	 * A stored value for display or sending: translated when it is exactly the
	 * English default, as stored otherwise.
	 *
	 * @param string $key    Key.
	 * @param mixed  $stored Stored value.
	 * @return mixed
	 */
	public static function render( string $key, $stored ) {
		if ( is_string( $stored ) && '' !== self::english( $key ) && self::english( $key ) === trim( $stored ) ) {
			return self::translated( $key );
		}
		return $stored;
	}
}
