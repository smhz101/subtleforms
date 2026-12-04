<?php
/**
 * Gives a script its texts from a .mo file when WordPress has no JSON file.
 *
 * WordPress reads script translations only from JSON files named after the
 * script file, so a translation made as a plain .mo (Loco Translate without
 * its JSON option, a custom file) never reaches the script. This helper reads
 * the text domain's .mo and adds the texts as locale data before the script
 * runs. Add-ons call it after wp_set_script_translations(); feature-detect it
 * with class_exists or is_callable (see docs/hooks.md).
 *
 * @package SubtleForms\Support
 * @since   2.15.1
 */

namespace SubtleForms\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class ScriptTranslations {

	/**
	 * Handles served, keyed by "domain|handle".
	 *
	 * @var array<string,bool>
	 */
	private static $added = array();

	/**
	 * Adds the .mo texts of a text domain to a script.
	 *
	 * Does nothing on an English site, for an unregistered handle, when a JSON
	 * file exists for the script, or when the domain has no .mo.
	 *
	 * @param string $handle  Registered script handle.
	 * @param string $domain  Text domain.
	 * @param string $path    The add-on's languages folder. WordPress's languages/plugins folder is checked first.
	 * @param array  $strings Msgids to send, as strings or arrays with `msgid` and optional `context`. Empty means every entry of the domain.
	 */
	public static function fallback( string $handle, string $domain, string $path = '', array $strings = array() ): void {
		$id = $domain . '|' . $handle;
		if ( '' === $domain || isset( self::$added[ $id ] ) || 'en_US' === determine_locale() || ! wp_script_is( $handle, 'registered' ) ) {
			return;
		}
		// A JSON file for the script is used as it is.
		$json = load_script_textdomain( $handle, $domain, $path );
		if ( is_string( $json ) && '' !== $json ) {
			return;
		}
		translate( $domain, $domain ); // phpcs:ignore WordPress.WP.I18n -- Loads the .mo just in time; the domain is the add-on's.
		if ( '' !== $path && get_translations_for_domain( $domain ) instanceof \NOOP_Translations ) {
			$locale = determine_locale();
			foreach ( array( WP_LANG_DIR . '/plugins', untrailingslashit( $path ) ) as $dir ) {
				if ( load_textdomain( $domain, $dir . '/' . $domain . '-' . $locale . '.mo', $locale ) ) {
					break;
				}
			}
		}
		$translations = get_translations_for_domain( $domain );
		if ( $translations instanceof \NOOP_Translations ) {
			return;
		}
		$plural = 'nplurals=2; plural=n != 1;';
		if ( ! empty( $translations->headers['Plural-Forms'] ) ) {
			$plural = (string) $translations->headers['Plural-Forms'];
		}
		$data = array(
			'' => array(
				'domain'       => $domain,
				'lang'         => determine_locale(),
				'plural_forms' => $plural,
			),
		);
		// Keyed by "context\4singular", whichever way the entries are stored.
		$entries = array();
		foreach ( $translations->entries as $entry ) {
			if ( $entry instanceof \Translation_Entry ) {
				$entries[ $entry->key() ] = $entry->translations;
			}
		}
		if ( array() === $strings ) {
			$list = array_keys( $entries );
		} else {
			$list = array();
			foreach ( $strings as $item ) {
				if ( is_string( $item ) ) {
					$list[] = $item;
				} elseif ( is_array( $item ) && isset( $item['msgid'] ) ) {
					$list[] = ( isset( $item['context'] ) ? $item['context'] . "\4" : '' ) . $item['msgid'];
				}
			}
		}
		foreach ( $list as $key ) {
			if ( isset( $data[ $key ] ) || empty( $entries[ $key ] ) ) {
				continue;
			}
			$forms = array_values( $entries[ $key ] );
			if ( '' !== implode( '', $forms ) ) {
				$data[ $key ] = $forms;
			}
		}
		if ( count( $data ) < 2 ) {
			return;
		}
		self::$added[ $id ] = true;
		wp_add_inline_script(
			$handle,
			'wp.i18n.setLocaleData( ' . wp_json_encode( $data ) . ', ' . wp_json_encode( $domain ) . ' );',
			'before'
		);
	}

	/** Test helper: forget the handles served. */
	public static function reset(): void {
		self::$added = array();
	}
}
