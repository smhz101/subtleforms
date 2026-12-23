<?php
/**
 * One-time use of submit tokens on sites without a persistent object cache.
 *
 * @package SubtleForms\Security
 */

namespace SubtleForms\Security;

use SubtleForms\Support\Logger;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * One row per used token (its MD5 hash) and the time the mark may go. A
 * claim is a single INSERT IGNORE, so of two requests with the same token
 * at the same moment exactly one gets the row.
 *
 * The table is created on activation and upgrade, but nothing depends on it:
 * when it is missing or a query fails, the caller falls back to a transient.
 * Expired rows are removed daily and the table is dropped on uninstall
 * (Uninstaller drops every subtleforms_ table).
 */
final class TokenClaims {

	/** Whether the unavailable table was logged in this request. */
	private static $logged = false;

	/**
	 * Table name.
	 */
	public static function table(): string {
		global $wpdb;
		return $wpdb->prefix . 'subtleforms_token_claims';
	}

	/**
	 * Hook the daily prune. Called once from Plugin::init().
	 */
	public static function register(): void {
		add_action( 'subtleforms_daily_cleanup', array( __CLASS__, 'prune' ) );
	}

	/**
	 * CREATE TABLE statement for dbDelta.
	 *
	 * @param string $table           Table name.
	 * @param string $charset_collate Charset and collation clause.
	 */
	public static function sql( string $table, string $charset_collate = '' ): string {
		return "CREATE TABLE {$table} (
  token_hash char(32) NOT NULL,
  expires_at int unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY  (token_hash),
  KEY expires_at (expires_at)
) {$charset_collate};";
	}

	/**
	 * Create the table through dbDelta. A failure is logged and changes
	 * nothing else: claims use the transient fallback until a later
	 * activation or upgrade creates the table.
	 */
	public static function install(): void {
		global $wpdb;
		if ( ! function_exists( 'dbDelta' ) ) {
			require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		}
		$suppress = $wpdb->suppress_errors( true );
		dbDelta( self::sql( self::table(), $wpdb->get_charset_collate() ) );
		$wpdb->suppress_errors( $suppress );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Schema check after install.
		if ( self::table() !== $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( self::table() ) ) ) ) {
			Logger::warning( 'SubtleForms: could not create %s; submit tokens are marked as used in transients instead.', self::table() );
		}
	}

	/**
	 * Mark a token as used.
	 *
	 * @param string $hash      MD5 of the token.
	 * @param int    $expiresAt Unix time after which the mark may be removed.
	 * @param int    $now       Unix time.
	 * @return bool|null True when this request claimed it, false when it was
	 *                   used before, null when the table cannot be used.
	 */
	public static function claim( string $hash, int $expiresAt, int $now ): ?bool {
		global $wpdb;
		if ( ! ( $wpdb instanceof \wpdb ) ) {
			return null;
		}
		$table    = self::table();
		$suppress = $wpdb->suppress_errors( true );
		// phpcs:disable PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Table name comes from $wpdb->prefix; the claim must be one atomic statement.
		$inserted = $wpdb->query( $wpdb->prepare( "INSERT IGNORE INTO {$table} (token_hash, expires_at) VALUES (%s, %d)", $hash, $expiresAt ) );
		$result   = null;
		if ( false !== $inserted && '' === (string) $wpdb->last_error ) {
			if ( 1 === (int) $inserted ) {
				$result = true;
			} else {
				// The token has a row. A mark that has expired but not yet been
				// pruned is taken over, again in one statement.
				$renewed = $wpdb->query( $wpdb->prepare( "UPDATE {$table} SET expires_at = %d WHERE token_hash = %s AND expires_at < %d", $expiresAt, $hash, $now ) );
				if ( false !== $renewed && '' === (string) $wpdb->last_error ) {
					$result = 1 === (int) $renewed;
				}
			}
		}
		// phpcs:enable PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		if ( null === $result ) {
			self::logUnavailable( (string) $wpdb->last_error );
		}
		$wpdb->suppress_errors( $suppress );
		return $result;
	}

	/**
	 * Remove a token's mark, so the visitor can send again with it.
	 *
	 * @param string $hash MD5 of the token.
	 */
	public static function release( string $hash ): void {
		global $wpdb;
		if ( ! ( $wpdb instanceof \wpdb ) ) {
			return;
		}
		$suppress = $wpdb->suppress_errors( true );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Single-row delete by primary key.
		$wpdb->delete( self::table(), array( 'token_hash' => $hash ), array( '%s' ) );
		$wpdb->suppress_errors( $suppress );
	}

	/**
	 * Remove expired marks. Runs daily.
	 *
	 * @param int|null $now Unix time. Defaults to now.
	 */
	public static function prune( $now = null ): void {
		global $wpdb;
		$now      = is_int( $now ) ? $now : time();
		$table    = self::table();
		$suppress = $wpdb->suppress_errors( true );
		// phpcs:ignore PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Table name comes from $wpdb->prefix.
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE expires_at < %d", $now ) );
		$wpdb->suppress_errors( $suppress );
	}

	/**
	 * Log once per request that the table could not be used.
	 *
	 * @param string $error Database error.
	 */
	private static function logUnavailable( string $error ): void {
		if ( self::$logged ) {
			return;
		}
		self::$logged = true;
		Logger::warning( 'SubtleForms: the token claims table could not be used; the transient is used instead. %s', $error );
	}
}
