<?php
/**
 * Runs email work in the right language.
 *
 * Emails are built and sent from cron, REST and Action Scheduler requests,
 * where the current locale can be the one of whoever triggered the request.
 * Every email path runs inside run(): the site language for the admin, the
 * language the form was submitted in for the visitor when it is known.
 *
 * @package SubtleForms
 * @since 2.13.0
 */

declare(strict_types=1);

namespace SubtleForms\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class EmailLocale {

	/**
	 * Call $callback with the locale switched, then switch back.
	 *
	 * @param callable    $callback Work to do.
	 * @param string|null $locale   Locale to use; the site locale when empty.
	 * @return mixed What $callback returns.
	 */
	public static function run( callable $callback, ?string $locale = null ) {
		$locale   = is_string( $locale ) && '' !== $locale ? $locale : get_locale();
		$switched = function_exists( 'switch_to_locale' ) && switch_to_locale( $locale );
		try {
			return $callback();
		} finally {
			if ( $switched ) {
				restore_previous_locale();
			}
		}
	}
}
