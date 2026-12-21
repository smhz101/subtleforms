<?php
/**
 * How answers are stored and shown, by field type.
 *
 * One place for the per-type rules that the save step, the entry screen, the
 * CSV export and the notification emails all need to agree on:
 *
 * - Paragraph (textarea) answers keep their line breaks.
 * - Rich text answers keep a small set of formatting tags.
 * - Password answers are never stored as typed. By default only the fact that
 *   one was given is kept; a field can opt in to storing a one-way hash.
 *   Passwords are left out of emails and CSV exports.
 *
 * @package SubtleForms\Support
 * @since   2.2.1
 */

namespace SubtleForms\Support;

use SubtleForms\Validation\Sanitizer;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Per-type storage and display rules for entry values.
 */
final class EntryValues {

	/**
	 * Stored value for a password that was given but not kept.
	 */
	public const PASSWORD_PROVIDED = true;

	/**
	 * Field types whose answers must never leave the site in emails or exports.
	 */
	public const SECRET_TYPES = array( 'password' );

	/**
	 * Field types whose answers are not handed back to the page after a post
	 * without AJAX (secrets, uploads, signatures and payment fields). Separate
	 * from SECRET_TYPES, which also decides what is emailed and saved.
	 */
	public const REDISPLAY_EXCLUDED_TYPES = array(
		'password',
		'file_upload',
		'image_upload',
		'signature',
		'payment_product',
		'payment_choice',
		'payment_amount',
		'payment_summary',
		'payment_coupon',
		'payment_hidden_price',
		'payment_card',
	);

	/**
	 * Read a setting from a field, flat or under `config`.
	 *
	 * @param array  $field Field node.
	 * @param string $name  Setting name.
	 * @return mixed|null
	 */
	public static function attr( array $field, string $name ) {
		if ( isset( $field['config'] ) && is_array( $field['config'] ) && array_key_exists( $name, $field['config'] ) ) {
			return $field['config'][ $name ];
		}
		return $field[ $name ] ?? null;
	}

	/**
	 * Whether a field's answers are secret (left out of emails and exports).
	 *
	 * @param array $field Field node.
	 * @return bool
	 */
	public static function isSecret( array $field ): bool {
		return in_array( (string) ( $field['type'] ?? '' ), self::SECRET_TYPES, true );
	}

	/**
	 * The value to store for a password answer.
	 *
	 * @param mixed $value Submitted password.
	 * @param array $field Field node.
	 * @return string|bool '' when empty, a hash when the field stores one,
	 *                     otherwise true ("a password was provided").
	 */
	public static function passwordForStorage( $value, array $field ) {
		if ( is_array( $value ) || is_object( $value ) ) {
			return '';
		}
		$value = (string) $value;
		if ( $value === '' ) {
			return '';
		}
		if ( ! empty( self::attr( $field, 'storeHash' ) ) && function_exists( 'wp_hash_password' ) ) {
			return wp_hash_password( $value );
		}
		return self::PASSWORD_PROVIDED;
	}

	/**
	 * Sanitize a paragraph answer, keeping its line breaks.
	 *
	 * @param mixed $value Submitted value.
	 * @return string
	 */
	public static function textarea( $value ): string {
		if ( is_array( $value ) || is_object( $value ) ) {
			return '';
		}
		$value = str_replace( array( "\r\n", "\r" ), "\n", (string) $value );
		return Sanitizer::keepLessThan(
			$value,
			function_exists( 'sanitize_textarea_field' ) ? 'sanitize_textarea_field' : static function ( string $text ): string {
				return trim( wp_strip_all_tags( $text ) );
			}
		);
	}

	/**
	 * Sanitize a stored answer by field type.
	 *
	 * @param mixed $value Submitted value (scalar).
	 * @param array $field Field node.
	 * @return mixed
	 */
	public static function sanitizeScalar( $value, array $field ) {
		$type = (string) ( $field['type'] ?? '' );
		switch ( $type ) {
			case 'textarea':
				return self::textarea( $value );
			case 'rich_text':
				return Sanitizer::sanitizeRichText( $value );
			case 'password':
				return self::passwordForStorage( $value, $field );
		}
		return null;
	}

	/**
	 * A readable label for a stored password value.
	 *
	 * @param mixed $value Stored value.
	 * @return string
	 */
	public static function passwordLabel( $value ): string {
		if ( $value === '' || $value === null || $value === false ) {
			return '';
		}
		if ( is_string( $value ) && preg_match( '/^\$(P|wp|2y|argon)/', $value ) ) {
			return __( 'Password provided (stored as a hash)', 'subtleforms' );
		}
		return __( 'Password provided', 'subtleforms' );
	}

	/**
	 * Keys of secret fields in a schema.
	 *
	 * @param array $schema Form schema.
	 * @return string[]
	 */
	public static function secretKeys( array $schema ): array {
		$keys = array();
		foreach ( FieldMapper::fields( $schema ) as $entry ) {
			if ( self::isSecret( $entry['field'] ) ) {
				$keys[] = $entry['key'];
			}
		}
		return $keys;
	}

	/**
	 * Keys of fields whose answers must not be handed back to the page, with
	 * the `_confirm` twin of each. Repeater children are not listed here, see
	 * withoutRedisplayExcluded().
	 *
	 * @param array $schema Form schema.
	 * @return string[]
	 */
	public static function redisplayExcludedKeys( array $schema ): array {
		$keys = array();
		foreach ( FieldMapper::fields( $schema ) as $entry ) {
			if ( in_array( $entry['type'], self::REDISPLAY_EXCLUDED_TYPES, true ) ) {
				$keys[] = $entry['key'];
				$keys[] = $entry['key'] . '_confirm';
			}
		}
		return $keys;
	}

	/**
	 * Answers without the ones that must not be handed back to the page,
	 * also inside Repeater rows.
	 *
	 * @param array $schema Form schema.
	 * @param array $values Answers.
	 * @return array
	 */
	public static function withoutRedisplayExcluded( array $schema, array $values ): array {
		$values = array_diff_key( $values, array_flip( self::redisplayExcludedKeys( $schema ) ) );
		foreach ( FieldMapper::fields( $schema ) as $entry ) {
			$key = $entry['key'];
			if ( ! Repeater::isRepeater( $entry['field'] ) || ! isset( $values[ $key ] ) || ! is_array( $values[ $key ] ) ) {
				continue;
			}
			$child = array( 'fields' => Repeater::children( $entry['field'] ) );
			foreach ( $values[ $key ] as $i => $row ) {
				if ( is_array( $row ) ) {
					$values[ $key ][ $i ] = self::withoutRedisplayExcluded( $child, $row );
				}
			}
		}
		return $values;
	}

	/**
	 * Format a stored answer as plain text for display, keeping line breaks.
	 * Uses the one answer formatter (2.4.0).
	 *
	 * @param mixed $value   Stored value.
	 * @param array $field   Field node.
	 * @param array $context Display context, see AnswerFormatter::text().
	 * @return string
	 */
	public static function toText( $value, array $field, array $context = array() ): string {
		return AnswerFormatter::text( $value, $field, $context );
	}

	/**
	 * Format a stored answer as HTML for an HTML email or screen.
	 *
	 * Line breaks become <br>, rich text keeps its allowed tags, everything
	 * else is escaped.
	 *
	 * @param mixed $value   Stored value.
	 * @param array $field   Field node.
	 * @param array $context Display context, see AnswerFormatter::text().
	 * @return string
	 */
	public static function toHtml( $value, array $field, array $context = array() ): string {
		return AnswerFormatter::html( $value, $field, $context );
	}

	/**
	 * Whether a stored answer is a drawn signature (a PNG or JPEG data URI).
	 *
	 * @param mixed $value Stored value.
	 * @return bool
	 */
	public static function isSignatureImage( $value ): bool {
		return is_string( $value ) && 1 === preg_match( '#^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$#', $value );
	}
}
