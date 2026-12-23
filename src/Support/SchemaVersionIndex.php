<?php
/**
 * One row per form and schema version.
 *
 * @package SubtleForms
 */

namespace SubtleForms\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Prepares the form schemas table for its unique (form_id, version) index
 * (2.17.0) and adds the index.
 *
 * Older builds could store two rows with the same version number for one form.
 * Before the index can be added those rows are renumbered. Nothing is deleted
 * and no schema content changes:
 *
 * - The row that a lookup by version returns today keeps its number, so every
 *   entry saved under that number opens with the same schema as before.
 * - The other rows of the group get new numbers above the form's highest
 *   version, in id order.
 * - The row the plugin serves today stays the one it serves: it is the only
 *   active row afterwards and forms.active_version points at it. When two
 *   rows of the top version could be served, it is the one whose content is
 *   the form's stored config (what the builder shows); failing that, the
 *   later save.
 *
 * Each form is renumbered in a transaction that first locks the form's row
 * and its schema rows, so a save or publish of that form at the same moment
 * waits for it instead of being undone by it.
 *
 * Run it under the upgrade lock. Running it again changes nothing.
 */
final class SchemaVersionIndex {

	/** Name of the unique index. */
	const INDEX = 'form_version';

	/**
	 * Rounds of renumbering and adding the index. A save that lands between
	 * the two can add a duplicate again; the next round handles it.
	 */
	const ROUNDS = 3;

	/** @var string */
	private $schemas;

	/** @var string */
	private $forms;

	/**
	 * @param string|null $schemasTable Defaults to the site's form schemas table.
	 * @param string|null $formsTable   Defaults to the site's forms table.
	 */
	public function __construct( ?string $schemasTable = null, ?string $formsTable = null ) {
		global $wpdb;
		$this->schemas = $schemasTable ?? $wpdb->prefix . 'subtleforms_form_schemas';
		$this->forms   = $formsTable ?? $wpdb->prefix . 'subtleforms_forms';
	}

	/**
	 * Whether the schemas table exists.
	 */
	public function tableExists(): bool {
		global $wpdb;
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Schema check during upgrade.
		return $this->schemas === $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $this->schemas ) ) );
	}

	/**
	 * Whether the unique index exists. Every index row is read and filtered
	 * here, since not every database layer supports SHOW INDEX ... WHERE.
	 */
	public function hasIndex(): bool {
		global $wpdb;
		// phpcs:ignore PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Table name comes from $wpdb->prefix.
		$rows = $wpdb->get_results( "SHOW INDEX FROM {$this->schemas}", ARRAY_A );
		foreach ( is_array( $rows ) ? $rows : array() as $row ) {
			$row = array_change_key_case( (array) $row, CASE_LOWER );
			if ( self::INDEX === ( $row['key_name'] ?? null ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Renumber duplicate versions, then add the index and confirm it.
	 *
	 * @return bool Whether the index exists afterwards.
	 */
	public function prepare(): bool {
		global $wpdb;
		$error = '';
		for ( $round = 1; $round <= self::ROUNDS; $round++ ) {
			if ( ! $this->renumberDuplicates() ) {
				return false;
			}
			if ( $this->hasIndex() ) {
				return true;
			}

			$suppress = $wpdb->suppress_errors( true );
			// phpcs:ignore PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.SchemaChange -- Table name comes from $wpdb->prefix; ALTER TABLE cannot use prepare().
			$wpdb->query( "ALTER TABLE {$this->schemas} ADD UNIQUE KEY form_version (form_id, version)" );
			$error = (string) $wpdb->last_error;
			$wpdb->suppress_errors( $suppress );

			if ( $this->hasIndex() ) {
				return true;
			}
		}
		Logger::error( 'SubtleForms: could not add the unique version index to %s; it is tried again later. %s', $this->schemas, $error );
		return false;
	}

	/**
	 * (form_id, version) pairs that have more than one row.
	 *
	 * @return array<int, array{form_id:int, version:int}>
	 */
	public function duplicateGroups(): array {
		global $wpdb;
		// phpcs:ignore PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Table name comes from $wpdb->prefix; no input.
		$rows = $wpdb->get_results( "SELECT form_id, version FROM {$this->schemas} GROUP BY form_id, version HAVING COUNT(*) > 1 ORDER BY form_id, version", ARRAY_A );
		return array_map(
			static function ( $row ) {
				return array(
					'form_id' => (int) $row['form_id'],
					'version' => (int) $row['version'],
				);
			},
			is_array( $rows ) ? $rows : array()
		);
	}

	/**
	 * Give every duplicate row its own number.
	 *
	 * @return bool False when a database write failed (nothing of that form is kept).
	 */
	public function renumberDuplicates(): bool {
		$formIds = array_unique( array_column( $this->duplicateGroups(), 'form_id' ) );

		$ok = true;
		foreach ( $formIds as $formId ) {
			$ok = $this->renumberForm( (int) $formId ) && $ok;
		}
		return $ok;
	}

	/**
	 * Renumber one form's duplicate rows in a transaction.
	 *
	 * @param int $formId Form ID.
	 */
	private function renumberForm( int $formId ): bool {
		global $wpdb;

		$wpdb->query( 'START TRANSACTION' ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching

		// Lock the form and all its schema rows first. A save or publish of
		// this form now waits until the commit, and everything below is read
		// after the lock, so it cannot be overtaken.
		// phpcs:disable PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Table names come from $wpdb->prefix.
		// SQLite has no row locks and lets one writer in at a time, so the
		// plain reads below are enough there.
		$forUpdate = self::onSqlite() ? '' : ' FOR UPDATE';
		$wpdb->get_col( $wpdb->prepare( "SELECT id FROM {$this->forms} WHERE id = %d{$forUpdate}", $formId ) );
		$wpdb->get_col( $wpdb->prepare( "SELECT id FROM {$this->schemas} WHERE form_id = %d{$forUpdate}", $formId ) );
		$ok = '' === (string) $wpdb->last_error;

		// The row the plugin serves today, found the way loadSchemaVersion() finds it.
		$served    = $ok ? $this->servedRow( $formId ) : null;
		$hadActive = null !== $served && 1 === (int) $served['active'];

		// Rows that give up their number: every row of a group except the one
		// a lookup by version returns (the same query loadSchemaVersion() runs).
		$versions = $ok ? $wpdb->get_col( $wpdb->prepare( "SELECT version FROM {$this->schemas} WHERE form_id = %d GROUP BY version HAVING COUNT(*) > 1", $formId ) ) : array();
		$move     = array();
		foreach ( (array) $versions as $version ) {
			$keep = $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$this->schemas} WHERE form_id = %d AND version = %d", $formId, (int) $version ), ARRAY_A );
			if ( ! $keep ) {
				continue;
			}
			$others = $wpdb->get_col( $wpdb->prepare( "SELECT id FROM {$this->schemas} WHERE form_id = %d AND version = %d AND id <> %d", $formId, (int) $version, (int) $keep['id'] ) );
			foreach ( (array) $others as $id ) {
				$move[] = (int) $id;
			}
		}
		$ok = $ok && '' === (string) $wpdb->last_error;
		sort( $move );

		$next = $ok && $move ? (int) $wpdb->get_var( $wpdb->prepare( "SELECT MAX(version) FROM {$this->schemas} WHERE form_id = %d", $formId ) ) : 0;
		foreach ( $move as $id ) {
			if ( ! $ok ) {
				break;
			}
			++$next;
			$ok = false !== $wpdb->query( $wpdb->prepare( "UPDATE {$this->schemas} SET version = %d WHERE id = %d", $next, $id ) );
		}

		// Which row ends up active: the served row when the form had an active
		// row. A form without one is served its highest version; if that is no
		// longer the same row, the served row is marked active so the form does
		// not change.
		$activate = null;
		if ( $ok && $move && null !== $served ) {
			if ( $hadActive ) {
				$activate = (int) $served['id'];
			} else {
				$latest = $this->servedRow( $formId );
				if ( $latest && (int) $latest['id'] !== (int) $served['id'] ) {
					$activate = (int) $served['id'];
				}
			}
		}

		if ( $ok && null !== $activate ) {
			$ok = false !== $wpdb->query( $wpdb->prepare( "UPDATE {$this->schemas} SET active = CASE WHEN id = %d THEN 1 ELSE 0 END WHERE form_id = %d", $activate, $formId ) );
			if ( $ok ) {
				$version = (int) $wpdb->get_var( $wpdb->prepare( "SELECT version FROM {$this->schemas} WHERE id = %d", $activate ) );
				// Only active_version changes. updated_at is set to itself so the
				// column's ON UPDATE clause leaves it as it was.
				$ok = false !== $wpdb->query( $wpdb->prepare( "UPDATE {$this->forms} SET active_version = %d, updated_at = updated_at WHERE id = %d", $version, $formId ) );
			}
		}
		// phpcs:enable PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching

		if ( ! $ok ) {
			$error = (string) $wpdb->last_error;
			$wpdb->query( 'ROLLBACK' ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
			Logger::error( 'SubtleForms: could not renumber the schema versions of form %d; it is tried again later. %s', $formId, $error );
			return false;
		}

		$wpdb->query( 'COMMIT' ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		if ( $move ) {
			wp_cache_delete( "subtleforms_form_{$formId}", 'subtleforms' );
			wp_cache_delete( "subtleforms_schema_{$formId}", 'subtleforms' );
			Logger::info( 'SubtleForms: gave %d schema rows of form %d their own version numbers.', count( $move ), $formId );
		}
		return true;
	}

	/**
	 * Whether the site runs on the SQLite Database Integration (Playground).
	 */
	private static function onSqlite(): bool {
		return defined( 'DB_ENGINE' ) && 'sqlite' === DB_ENGINE;
	}

	/**
	 * The row FormsRepository::loadSchemaVersion() serves for a form when no
	 * version is asked for: the newest active row, else the newest row.
	 *
	 * When two rows share that top version, the query may return either of
	 * them, depending on the index MySQL picks. Then the row whose content is
	 * the form's stored config is taken (setActiveSchemaVersion() copied it
	 * there, so the builder shows it); when none or more than one matches,
	 * the later save (higher id).
	 *
	 * @return array<string, mixed>|null
	 */
	private function servedRow( int $formId ): ?array {
		global $wpdb;
		// phpcs:disable PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- Table names come from $wpdb->prefix.
		$scope = 'AND active = 1';
		$top   = $wpdb->get_var( $wpdb->prepare( "SELECT MAX(version) FROM {$this->schemas} WHERE form_id = %d AND active = 1", $formId ) );
		if ( null === $top ) {
			$scope = '';
			$top   = $wpdb->get_var( $wpdb->prepare( "SELECT MAX(version) FROM {$this->schemas} WHERE form_id = %d", $formId ) );
		}
		if ( null === $top ) {
			return null;
		}
		$rows = $wpdb->get_results( $wpdb->prepare( "SELECT * FROM {$this->schemas} WHERE form_id = %d AND version = %d {$scope} ORDER BY id DESC", $formId, (int) $top ), ARRAY_A );
		if ( ! is_array( $rows ) || ! $rows ) {
			return null;
		}
		if ( 1 === count( $rows ) ) {
			return $rows[0];
		}

		$config  = $wpdb->get_var( $wpdb->prepare( "SELECT config FROM {$this->forms} WHERE id = %d", $formId ) );
		$matches = array_values(
			array_filter(
				$rows,
				static function ( $row ) use ( $config ) {
					return null !== $config && (string) $row['schema_data'] === (string) $config;
				}
			)
		);
		// phpcs:enable PluginCheck.Security.DirectDB.UnescapedDBParameter, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		return 1 === count( $matches ) ? $matches[0] : $rows[0];
	}
}
