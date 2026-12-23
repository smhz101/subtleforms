<?php
/**
 * Per-form lock around counting and storing an entry.
 *
 * @package SubtleForms\Engine
 */

namespace SubtleForms\Engine;

use SubtleForms\Support\Logger;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A MySQL named lock (GET_LOCK) per form. It is held only while a request
 * counts the form's entries again and stores its own, so two requests
 * cannot both see room under an entry limit and both store. No transaction
 * is opened.
 *
 * When the lock cannot be taken (timeout, a database proxy without named
 * locks, SQLite), the request goes on without it; that is logged once.
 */
final class EntryLock {

	/** Seconds to wait for the lock. */
	const WAIT_SECONDS = 3;

	/** Whether "lock unavailable" was logged in this request. */
	private static $logged = false;

	/**
	 * Lock name: a hash of the database name, table prefix and form ID, so
	 * sites that share a database server do not share locks. 50 characters
	 * (MySQL allows 64).
	 *
	 * @param int $formId Form ID.
	 */
	public static function name( int $formId ): string {
		global $wpdb;
		return 'subtleforms_entry_' . md5( (string) $wpdb->dbname . '|' . $wpdb->prefix . '|' . $formId );
	}

	/**
	 * Take the lock for a form.
	 *
	 * @param int $formId Form ID.
	 * @return string|null The lock name to pass to release(), or null when
	 *                     the lock could not be taken.
	 */
	public static function acquire( int $formId ): ?string {
		global $wpdb;
		if ( defined( 'DB_ENGINE' ) && 'sqlite' === DB_ENGINE ) {
			// SQLite has no named locks and lets one writer in at a time.
			return null;
		}
		$name     = self::name( $formId );
		$suppress = $wpdb->suppress_errors( true );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Named lock; must not be cached.
		$got = $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, %d)', $name, self::WAIT_SECONDS ) );
		$error = (string) $wpdb->last_error;
		$wpdb->suppress_errors( $suppress );
		if ( '1' === (string) $got ) {
			return $name;
		}
		if ( ! self::$logged ) {
			self::$logged = true;
			Logger::warning( 'SubtleForms: could not take the entry lock for form %d; the entry limits are checked without it. %s', $formId, $error );
		}
		return null;
	}

	/**
	 * Release a lock taken by acquire(). Does nothing for null.
	 *
	 * @param string|null $name Lock name from acquire().
	 */
	public static function release( ?string $name ): void {
		if ( null === $name ) {
			return;
		}
		global $wpdb;
		$suppress = $wpdb->suppress_errors( true );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Named lock; must not be cached.
		$wpdb->get_var( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $name ) );
		$wpdb->suppress_errors( $suppress );
	}
}
