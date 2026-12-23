<?php
// phpcs:disable -- Test file; not shipped in production plugin.
namespace SubtleForms\Tests\WP;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/ScratchDatabase.php';

use SubtleForms\Activator;
use SubtleForms\Repositories\FormsRepository;
use SubtleForms\Support\EntrySchema;
use SubtleForms\Support\SchemaVersionIndex;

/**
 * One row per form and schema version (2.17.0), against MySQL.
 *
 * Every test runs in its own scratch database (ScratchDatabase), with its own
 * options and plugin tables, so the site's forms and entries are never read
 * or written.
 */
final class SchemaVersionIndex2170Test extends \PHPUnit\Framework\TestCase {

	/** @var ScratchDatabase */
	private $scratch;

	/** @var callable[] */
	private $filters = array();

	protected function setUp(): void {
		parent::setUp();
		$this->scratch = ScratchDatabase::create( $this );
		$this->scratch->enter();
		$this->assertTrue( Activator::activate(), 'new install completes' );
	}

	protected function tearDown(): void {
		foreach ( $this->filters as $filter ) {
			remove_filter( 'query', $filter );
		}
		$this->scratch->drop();
		parent::tearDown();
	}

	private function schemas(): string {
		return $GLOBALS['wpdb']->prefix . 'subtleforms_form_schemas';
	}

	private function forms(): string {
		return $GLOBALS['wpdb']->prefix . 'subtleforms_forms';
	}

	private function addForm( string $status, ?int $activeVersion ): int {
		global $wpdb;
		$wpdb->insert(
			$this->forms(),
			array(
				'title'          => 'Form',
				'config'         => '{"marker":"config"}',
				'status'         => $status,
				'active_version' => $activeVersion,
				'created_at'     => '2020-01-02 03:04:05',
				'updated_at'     => '2020-01-02 03:04:05',
			)
		);
		return (int) $wpdb->insert_id;
	}

	private function addRow( int $formId, int $version, bool $active, string $title ): int {
		global $wpdb;
		$wpdb->insert(
			$this->schemas(),
			array(
				'form_id'     => $formId,
				'version'     => $version,
				'schema_data' => wp_json_encode(
					array(
						'schema_version' => 1,
						// type as migrate_form_types() stores it, so activation leaves the row as seeded.
						'metadata'       => array( 'name' => 'f', 'title' => $title, 'type' => 'regular' ),
						'fields'         => array(),
					)
				),
				'active'      => $active ? 1 : 0,
				'created_at'  => '2020-01-02 03:04:05',
			)
		);
		$this->assertSame( '', $wpdb->last_error );
		return (int) $wpdb->insert_id;
	}

	private function addEntry( int $formId, int $version ): array {
		global $wpdb;
		$row = array(
			'form_id'        => $formId,
			'schema_version' => $version,
			'payload'        => '{}',
			'meta'           => '{}',
			'status'         => 'unread',
		);
		$wpdb->insert( $wpdb->prefix . 'subtleforms_submissions', $row );
		return $row;
	}

	private function dropIndex(): void {
		global $wpdb;
		$wpdb->query( "ALTER TABLE {$this->schemas()} DROP INDEX " . SchemaVersionIndex::INDEX );
		$this->assertFalse( ( new SchemaVersionIndex() )->hasIndex() );
	}

	/** Title of the schema the plugin serves for a form. */
	private function served( int $formId ): string {
		wp_cache_flush();
		$loaded = ( new FormsRepository() )->loadSchemaVersion( $formId );
		return (string) ( $loaded['schema']['metadata']['title'] ?? '' );
	}

	/** Title of the schema an entry opens with. */
	private function opens( array $entry ): string {
		$cache = new \ReflectionProperty( EntrySchema::class, 'cache' );
		$cache->setAccessible( true );
		$cache->setValue( null, array() );
		wp_cache_flush();
		$schema = EntrySchema::forEntry( $entry );
		return (string) ( $schema['metadata']['title'] ?? '' );
	}

	private function table( string $table ): array {
		global $wpdb;
		return $wpdb->get_results( "SELECT * FROM {$table} ORDER BY id", ARRAY_A );
	}

	private function versionOf( int $rowId ): int {
		global $wpdb;
		return (int) $wpdb->get_var( $wpdb->prepare( "SELECT version FROM {$this->schemas()} WHERE id = %d", $rowId ) );
	}

	private function activeRows( int $formId ): array {
		global $wpdb;
		return array_map( 'intval', $wpdb->get_col( $wpdb->prepare( "SELECT id FROM {$this->schemas()} WHERE form_id = %d AND active = 1", $formId ) ) );
	}

	private function addFilter( callable $filter ): void {
		$this->filters[] = $filter;
		add_filter( 'query', $filter );
	}

	public function test_a_new_install_has_the_index_and_dbdelta_has_nothing_left_to_change(): void {
		global $wpdb;
		$this->assertTrue( ( new SchemaVersionIndex() )->hasIndex() );
		$this->assertSame( SUBTLEFORMS_VERSION, get_option( 'subtleforms_db_version' ) );

		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$this->assertSame( array(), dbDelta( Activator::schemas_table_sql( $this->schemas(), $wpdb->get_charset_collate() ), false ) );
	}

	public function test_the_upgrade_renumbers_duplicates_and_every_form_and_entry_opens_as_before(): void {
		global $wpdb;
		$this->dropIndex();

		// A: both rows of the duplicate pair are active.
		$a  = $this->addForm( 'published', 2 );
		$a1 = $this->addRow( $a, 1, false, 'A1' );
		$a2 = $this->addRow( $a, 2, true, 'A2' );
		$a3 = $this->addRow( $a, 2, true, 'A3' );
		// B: two duplicate groups; the active row is not the first of its group.
		$b  = $this->addForm( 'published', 2 );
		$b1 = $this->addRow( $b, 1, false, 'B1' );
		$b2 = $this->addRow( $b, 1, false, 'B2' );
		$b3 = $this->addRow( $b, 1, false, 'B3' );
		$b4 = $this->addRow( $b, 2, false, 'B4' );
		$b5 = $this->addRow( $b, 2, true, 'B5' );
		// C: a draft with no active row; the duplicates are its highest version.
		$c  = $this->addForm( 'draft', null );
		$c1 = $this->addRow( $c, 1, false, 'C1' );
		$c2 = $this->addRow( $c, 1, false, 'C2' );
		// D: no duplicates.
		$d  = $this->addForm( 'published', 1 );
		$d1 = $this->addRow( $d, 1, true, 'D1' );
		// E: a draft with no active row, where renumbering would make an older
		// copy the newest version: the served row is marked active instead.
		$e  = $this->addForm( 'draft', null );
		$e1 = $this->addRow( $e, 1, false, 'E1' );
		$e2 = $this->addRow( $e, 2, false, 'E2' );
		$e3 = $this->addRow( $e, 2, false, 'E3' );
		$e4 = $this->addRow( $e, 1, false, 'E4' );

		$entries = array(
			$this->addEntry( $a, 1 ),
			$this->addEntry( $a, 2 ),
			$this->addEntry( $b, 1 ),
			$this->addEntry( $b, 2 ),
			$this->addEntry( $c, 1 ),
			$this->addEntry( $d, 1 ),
			$this->addEntry( $e, 1 ),
			$this->addEntry( $e, 2 ),
		);

		$forms        = array( $a, $b, $c, $d, $e );
		$servedBefore = array();
		foreach ( $forms as $form ) {
			$servedBefore[ $form ] = $this->served( $form );
		}
		// Where two rows share the top version, 2.16.3 serves either one,
		// depending on the index MySQL uses for the query.
		$this->assertContains( $servedBefore[ $a ], array( 'A2', 'A3' ) );
		$this->assertSame( 'B5', $servedBefore[ $b ] );
		$this->assertContains( $servedBefore[ $c ], array( 'C1', 'C2' ) );
		$this->assertSame( 'D1', $servedBefore[ $d ] );
		$this->assertContains( $servedBefore[ $e ], array( 'E2', 'E3' ) );

		$opensBefore = array_map( array( $this, 'opens' ), $entries );
		// A lookup by version returns the lowest id of a group: the row that keeps its number.
		$this->assertSame( array( 'A1', 'A2', 'B1', 'B4', 'C1', 'D1', 'E1', 'E2' ), $opensBefore );
		$rowsBefore  = array_column( $this->table( $this->schemas() ), 'schema_data', 'id' );
		$formsBefore = $this->table( $this->forms() );

		update_option( 'subtleforms_db_version', '2.16.3' );
		$this->assertTrue( Activator::maybe_upgrade( '2.17.0' ) );
		$this->assertSame( '2.17.0', get_option( 'subtleforms_db_version' ) );
		$this->assertTrue( ( new SchemaVersionIndex() )->hasIndex() );
		$this->assertSame( array(), ( new SchemaVersionIndex() )->duplicateGroups() );

		// No row lost, no schema content changed.
		$this->assertSame( $rowsBefore, array_column( $this->table( $this->schemas() ), 'schema_data', 'id' ) );

		// The first row of each group keeps its number, the others follow the
		// form's highest version in id order.
		$this->assertSame( array( 1, 2, 3 ), array( $this->versionOf( $a1 ), $this->versionOf( $a2 ), $this->versionOf( $a3 ) ) );
		$this->assertSame( array( 1, 3, 4, 2, 5 ), array( $this->versionOf( $b1 ), $this->versionOf( $b2 ), $this->versionOf( $b3 ), $this->versionOf( $b4 ), $this->versionOf( $b5 ) ) );
		$this->assertSame( array( 1, 2 ), array( $this->versionOf( $c1 ), $this->versionOf( $c2 ) ) );
		$this->assertSame( 1, $this->versionOf( $d1 ) );
		$this->assertSame( array( 1, 2, 3, 4 ), array( $this->versionOf( $e1 ), $this->versionOf( $e2 ), $this->versionOf( $e3 ), $this->versionOf( $e4 ) ) );

		// Each form serves a row it could serve before; of two that shared
		// the top version, the later save. Every entry opens as before.
		$servedAfter = array( $a => 'A3', $b => 'B5', $c => 'C2', $d => 'D1', $e => 'E3' );
		foreach ( $servedAfter as $form => $title ) {
			$this->assertSame( $title, $this->served( $form ), "form {$form} serves the later save" );
		}
		$this->assertSame( $opensBefore, array_map( array( $this, 'opens' ), $entries ) );

		// A form that had an active row has exactly one, the served one. A form
		// without one stays without one unless the served row would change (E).
		$activeAfter = array( $a => array( $a3 ), $b => array( $b5 ), $c => array(), $d => array( $d1 ), $e => array( $e3 ) );
		$versionAfter = array( $a => '3', $b => '5', $c => null, $d => '1', $e => '3' );
		foreach ( $forms as $form ) {
			$this->assertSame( $activeAfter[ $form ], $this->activeRows( $form ), "active rows of form {$form}" );
			$this->assertSame( $versionAfter[ $form ], $wpdb->get_var( $wpdb->prepare( "SELECT active_version FROM {$this->forms()} WHERE id = %d", $form ) ), "active_version of form {$form}" );
		}

		// Only active_version changed on the forms table: status (the draft
		// stays a draft), config and updated_at are as they were.
		$formsAfter = $this->table( $this->forms() );
		foreach ( $formsBefore as $i => $before ) {
			unset( $before['active_version'] );
			$after = $formsAfter[ $i ];
			unset( $after['active_version'] );
			$this->assertSame( $before, $after );
		}
		$this->assertSame( 'draft', $formsAfter[2]['status'] );
		$this->assertSame( 'draft', $formsAfter[4]['status'] );

		// A second run changes nothing.
		$schemasOnce = $this->table( $this->schemas() );
		$formsOnce   = $this->table( $this->forms() );
		$this->assertTrue( ( new SchemaVersionIndex() )->prepare() );
		$this->assertTrue( Activator::maybe_upgrade( '2.17.1' ) );
		$this->assertSame( $schemasOnce, $this->table( $this->schemas() ) );
		$this->assertSame( $formsOnce, $this->table( $this->forms() ) );
	}

	public function test_an_index_that_cannot_be_added_leaves_the_version_and_the_next_admin_load_adds_it(): void {
		$this->dropIndex();
		$form = $this->addForm( 'published', 1 );
		$this->addRow( $form, 1, true, 'One' );
		$this->addRow( $form, 1, false, 'Two' );

		$this->addFilter(
			static function ( $sql ) {
				return str_replace( 'ADD UNIQUE KEY form_version (form_id, version)', 'ADD UNIQUE KEY form_version (form_id, no_such_column)', $sql );
			}
		);
		update_option( 'subtleforms_db_version', '2.16.3' );
		$this->assertTrue( Activator::maybe_upgrade( '2.17.0' ) );
		$this->assertSame( '2.16.3', get_option( 'subtleforms_db_version' ), 'version not written' );
		$this->assertFalse( ( new SchemaVersionIndex() )->hasIndex() );
		$this->assertFalse( get_option( Activator::UPGRADE_LOCK ), 'lock released' );

		// The site keeps working without the index.
		$this->assertSame( 'One', $this->served( $form ) );
		$this->assertSame( 3, ( new FormsRepository() )->saveSchemaVersion( $form, array( 'metadata' => array( 'name' => 'f' ), 'fields' => array() ) ) );

		remove_all_filters( 'query' );
		$this->filters = array();
		// The next automatic attempt waits an hour.
		$this->assertFalse( Activator::maybe_upgrade( '2.17.0' ), 'waits after a failed attempt' );
		$this->assertSame( '2.16.3', get_option( 'subtleforms_db_version' ) );
		$wait          = get_option( Activator::UPGRADE_RETRY );
		$wait['until'] = time() - 1;
		update_option( Activator::UPGRADE_RETRY, $wait, false );

		$this->assertTrue( Activator::maybe_upgrade( '2.17.0' ) );
		$this->assertFalse( get_option( Activator::UPGRADE_RETRY ), 'wait cleared after success' );
		$this->assertSame( '2.17.0', get_option( 'subtleforms_db_version' ) );
		$this->assertTrue( ( new SchemaVersionIndex() )->hasIndex() );
		$this->assertSame( 'One', $this->served( $form ) );
	}

	private function schemaData( int $rowId ): string {
		global $wpdb;
		return (string) $wpdb->get_var( $wpdb->prepare( "SELECT schema_data FROM {$this->schemas()} WHERE id = %d", $rowId ) );
	}

	/** Point a form's config and draft at a row, as setActiveSchemaVersion() does. */
	private function builderShows( int $formId, int $rowId ): void {
		global $wpdb;
		$data = $this->schemaData( $rowId );
		$wpdb->update( $this->forms(), array( 'config' => $data, 'draft_schema' => $data ), array( 'id' => $formId ) );
	}

	private function formRow( int $formId ): array {
		global $wpdb;
		return $wpdb->get_row( $wpdb->prepare( "SELECT * FROM {$this->forms()} WHERE id = %d", $formId ), ARRAY_A );
	}

	/** The live form, forms.config and forms.active_version agree. */
	private function assertLiveFormAgrees( int $formId, string $title ): void {
		$form   = $this->formRow( $formId );
		$active = $this->activeRows( $formId );
		$this->assertCount( 1, $active, 'one active row' );
		$this->assertSame( $title, $this->served( $formId ), 'live form' );
		$this->assertSame( $title, json_decode( $form['config'], true )['metadata']['title'] ?? null, 'forms.config' );
		$this->assertSame( $this->schemaData( $active[0] ), $form['config'] );
		$this->assertSame( $this->versionOf( $active[0] ), (int) $form['active_version'] );
	}

	public function test_tied_active_rows_keep_serving_the_copy_the_builder_shows(): void {
		$this->dropIndex();

		// The builder's copy is the first row of the tie, not the later save.
		$f  = $this->addForm( 'published', 2 );
		$this->addRow( $f, 1, false, 'F1' );
		$f2 = $this->addRow( $f, 2, true, 'Builder' );
		$f3 = $this->addRow( $f, 2, true, 'Other' );
		$this->builderShows( $f, $f2 );

		// The builder's copy is the later save.
		$g  = $this->addForm( 'published', 1 );
		$g1 = $this->addRow( $g, 1, true, 'Other' );
		$g2 = $this->addRow( $g, 1, true, 'Builder' );
		$this->builderShows( $g, $g2 );

		// Neither copy matches forms.config: the later save.
		$h  = $this->addForm( 'published', 1 );
		$this->addRow( $h, 1, true, 'Earlier' );
		$h2 = $this->addRow( $h, 1, true, 'Later' );

		// Both copies match forms.config: the later save.
		$k  = $this->addForm( 'published', 1 );
		$this->addRow( $k, 1, true, 'Same' );
		$k2 = $this->addRow( $k, 1, true, 'Same' );
		$this->builderShows( $k, $k2 );

		update_option( 'subtleforms_db_version', '2.16.3' );
		$this->assertTrue( Activator::maybe_upgrade( '2.17.0' ) );
		$this->assertTrue( ( new SchemaVersionIndex() )->hasIndex() );

		$this->assertSame( array( $f2 ), $this->activeRows( $f ) );
		$this->assertSame( array( 2, 3 ), array( $this->versionOf( $f2 ), $this->versionOf( $f3 ) ) );
		$this->assertLiveFormAgrees( $f, 'Builder' );

		$this->assertSame( array( $g2 ), $this->activeRows( $g ) );
		$this->assertSame( array( 1, 2 ), array( $this->versionOf( $g1 ), $this->versionOf( $g2 ) ) );
		$this->assertLiveFormAgrees( $g, 'Builder' );

		$this->assertSame( array( $h2 ), $this->activeRows( $h ) );
		$this->assertSame( 'Later', $this->served( $h ) );

		$this->assertSame( array( $k2 ), $this->activeRows( $k ) );
		$this->assertLiveFormAgrees( $k, 'Same' );
	}

	public function test_a_publish_during_the_upgrade_waits_and_stays_published(): void {
		$this->dropIndex();
		$form = $this->addForm( 'published', 2 );
		$this->addRow( $form, 1, false, 'One' );
		$live = $this->addRow( $form, 2, true, 'Live' );
		$this->addRow( $form, 2, true, 'Copy' );
		$this->builderShows( $form, $live );

		// While the upgrade holds this form's rows, a publish of the form starts
		// in another process.
		$schemas   = $this->schemas();
		$scratch   = $this->scratch;
		$publish   = null;
		$waited    = null;
		$this->addFilter(
			static function ( $sql ) use ( $schemas, $scratch, $form, &$publish, &$waited ) {
				if ( null === $publish && 0 === strpos( $sql, "UPDATE {$schemas} SET version" ) ) {
					$publish = $scratch->start( array( 'publish' ), array( (string) $form ) );
					usleep( 1500000 );
					$waited = $scratch->running( $publish );
				}
				return $sql;
			}
		);

		update_option( 'subtleforms_db_version', '2.16.3' );
		$this->assertTrue( Activator::maybe_upgrade( '2.17.0' ) );
		$this->assertNotNull( $publish, 'the publish ran during the upgrade' );
		$result = $scratch->finish( $publish )[0];

		$this->assertTrue( $waited, 'the publish waited for the upgrade' );
		$this->assertArrayNotHasKey( 'error', (array) $result, wp_json_encode( $result ) );
		$this->assertSame( 4, $result['version'], 'the publish took the next free number' );
		$this->assertTrue( ( new SchemaVersionIndex() )->hasIndex() );
		$this->assertSame( array(), ( new SchemaVersionIndex() )->duplicateGroups() );
		$this->assertLiveFormAgrees( $form, 'Published' );
	}

	public function test_an_upgrade_that_starts_while_a_publish_is_saving_waits_for_it(): void {
		$this->dropIndex();
		$form = $this->addForm( 'published', 2 );
		$this->addRow( $form, 1, false, 'One' );
		$live = $this->addRow( $form, 2, true, 'Live' );
		$copy = $this->addRow( $form, 2, true, 'Copy' );
		$this->builderShows( $form, $live );

		// The publish has read the highest version (2) and is about to insert 3.
		$paused = tempnam( sys_get_temp_dir(), 'sfpause' );
		unlink( $paused );
		$publish = $this->scratch->start( array( 'publish' ), array( (string) $form, $paused ) );
		for ( $i = 0; $i < 200 && ! file_exists( $paused ); $i++ ) {
			usleep( 50000 );
		}
		$this->assertFileExists( $paused, 'the publish reached its insert' );
		unlink( $paused );

		update_option( 'subtleforms_db_version', '2.16.3' );
		$this->assertTrue( Activator::maybe_upgrade( '2.17.0' ) );
		$result = $this->scratch->finish( $publish )[0];

		$this->assertArrayNotHasKey( 'error', (array) $result, wp_json_encode( $result ) );
		$this->assertSame( 3, $result['version'], 'the publish kept the number it read' );
		$this->assertSame( 4, $this->versionOf( $copy ), 'the renumbering ran after it' );
		$this->assertTrue( ( new SchemaVersionIndex() )->hasIndex() );
		$this->assertSame( array(), ( new SchemaVersionIndex() )->duplicateGroups() );
		$this->assertLiveFormAgrees( $form, 'Published' );
	}

	/**
	 * Make the next $times saves read a version number one lower than the
	 * highest, as a save would that read just before another save stored its
	 * version, so each of them meets a taken version. (A competing save
	 * cannot be injected on the same connection: the save's rollback would
	 * remove it again.)
	 */
	private function collide( int $formId, int $times, int &$inserts ): void {
		$schemas = $this->schemas();
		$this->addFilter(
			static function ( $sql ) use ( &$times, &$inserts, $schemas ) {
				if ( 0 === strpos( $sql, "INSERT INTO `{$schemas}`" ) ) {
					++$inserts;
				} elseif ( $times > 0 && 0 === strpos( $sql, "SELECT MAX(version) FROM {$schemas} WHERE form_id" ) ) {
					--$times;
					$sql = str_replace( 'SELECT MAX(version) FROM', 'SELECT MAX(version) - 1 FROM', $sql );
				}
				return $sql;
			}
		);
	}

	private function schema(): array {
		return array( 'metadata' => array( 'name' => 'f', 'title' => 'Saved' ), 'fields' => array() );
	}

	public function test_a_save_that_meets_a_taken_version_takes_the_next_one_without_printing_an_error(): void {
		global $wpdb;
		$form = $this->addForm( 'published', 1 );
		$this->addRow( $form, 1, true, 'One' );
		$this->addRow( $form, 2, false, 'Two' );

		$inserts = 0;
		$this->collide( $form, 1, $inserts );
		$wpdb->show_errors( true );
		ob_start();
		$version = ( new FormsRepository() )->saveSchemaVersion( $form, $this->schema() );
		$printed = ob_get_clean();
		$wpdb->show_errors( false );

		$this->assertSame( 3, $version, 'version 2 was taken, so the save took 3' );
		$this->assertSame( 2, $inserts );
		$this->assertSame( '', $printed );
		$this->assertSame( 'Saved', ( new FormsRepository() )->loadSchemaVersion( $form, 3 )['schema']['metadata']['title'] );
	}

	public function test_a_save_gives_up_after_five_taken_versions(): void {
		$form = $this->addForm( 'published', 1 );
		$this->addRow( $form, 1, true, 'One' );

		$inserts = 0;
		$this->collide( $form, 100, $inserts );
		try {
			( new FormsRepository() )->saveSchemaVersion( $form, $this->schema() );
			$this->fail( 'expected an exception' );
		} catch ( \RuntimeException $e ) {
			$this->assertSame( FormsRepository::SAVE_ATTEMPTS, $inserts );
		}
	}

	public function test_another_database_error_on_save_is_not_retried(): void {
		$form    = $this->addForm( 'published', 1 );
		$inserts = 0;
		$schemas = $this->schemas();
		$this->addFilter(
			static function ( $sql ) use ( &$inserts, $schemas ) {
				if ( 0 === strpos( $sql, "INSERT INTO `{$schemas}`" ) ) {
					++$inserts;
					return str_replace( '(`form_id`', '(`no_such_column`', $sql );
				}
				return $sql;
			}
		);

		$this->expectException( \RuntimeException::class );
		try {
			( new FormsRepository() )->saveSchemaVersion( $form, $this->schema() );
		} finally {
			$this->assertSame( 1, $inserts );
		}
	}

	public function test_parallel_saves_each_get_their_own_version(): void {
		$form = $this->addForm( 'published', 1 );
		$this->addRow( $form, 1, true, 'One' );

		// As many saves at once as a save has attempts: each round one of them
		// wins, so the last one still succeeds on its final attempt.
		$results  = $this->scratch->race( array_fill( 0, FormsRepository::SAVE_ATTEMPTS, 'save' ), array( (string) $form ) );
		$versions = array_column( $results, 'version' );
		sort( $versions );

		$this->assertSame( range( 2, 1 + FormsRepository::SAVE_ATTEMPTS ), $versions, wp_json_encode( $results ) );
		$this->assertSame( array(), ( new SchemaVersionIndex() )->duplicateGroups() );
	}

	public function test_of_parallel_requests_only_one_takes_the_upgrade_lock(): void {
		$results = $this->scratch->race( array_fill( 0, 4, 'lock' ) );
		$this->assertSame( 1, count( array_filter( array_column( $results, 'locked' ) ) ), wp_json_encode( $results ) );

		// A lock that is still fresh is not taken over.
		$results = $this->scratch->race( array_fill( 0, 3, 'lock' ) );
		$this->assertSame( 0, count( array_filter( array_column( $results, 'locked' ) ) ), wp_json_encode( $results ) );
	}

	public function test_of_parallel_requests_only_one_takes_over_an_old_lock(): void {
		global $wpdb;
		// An old lock as 2.16.3 stored it: the time only.
		$wpdb->insert( $wpdb->options, array( 'option_name' => Activator::UPGRADE_LOCK, 'option_value' => (string) ( time() - 3600 ), 'autoload' => 'off' ) );

		$results = $this->scratch->race( array_fill( 0, 4, 'lock' ) );
		$this->assertSame( 1, count( array_filter( array_column( $results, 'locked' ) ) ), wp_json_encode( $results ) );
	}
}
