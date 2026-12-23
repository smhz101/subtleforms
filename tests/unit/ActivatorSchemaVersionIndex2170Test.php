<?php
// phpcs:disable -- Unit test file; not shipped in production plugin.
/**
 * The database version is stored only once the form schemas table has its
 * unique version index (2.17.0). The SQL side of renumbering and the index is
 * covered against MySQL in tests/wp/SchemaVersionIndex2170Test.php.
 *
 * @package SubtleForms\Tests\Unit
 */

namespace SubtleForms\Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * @runTestsInSeparateProcesses
 * @preserveGlobalState disabled
 */
final class ActivatorSchemaVersionIndex2170Test extends TestCase {

	/** @var \SF_Activator_Wpdb */
	private $db;

	protected function setUp(): void {
		require_once __DIR__ . '/fixtures/activator-stubs.php';
		$GLOBALS['sf_test_options']   = array( 'subtleforms_db_version' => '2.16.3' );
		$GLOBALS['sf_test_scheduled'] = array();
		$GLOBALS['sf_test_dbdelta']   = array();
		$this->db                     = new \SF_Activator_Wpdb();
		$GLOBALS['wpdb']              = $this->db;
		$GLOBALS['wp_version']        = '6.8';
	}

	private function schemasTableDelta(): bool {
		foreach ( $GLOBALS['sf_test_dbdelta'] as $sql ) {
			if ( false !== strpos( (string) $sql, 'CREATE TABLE wp_subtleforms_form_schemas ' ) ) {
				return true;
			}
		}
		return false;
	}

	public function test_the_schemas_table_has_a_unique_index_on_form_and_version(): void {
		$sql = \SubtleForms\Activator::schemas_table_sql( 'wp_subtleforms_form_schemas' );
		$this->assertStringContainsString( 'UNIQUE KEY form_version (form_id,version)', $sql );
	}

	public function test_an_index_that_cannot_be_added_leaves_the_version_and_the_next_run_adds_it(): void {
		$this->db->has_index          = false;
		$this->db->index_can_be_added = false;

		$this->assertTrue( \SubtleForms\Activator::maybe_upgrade( '2.17.0' ) );
		$this->assertSame( '2.16.3', $GLOBALS['sf_test_options']['subtleforms_db_version'], 'version not written' );
		$this->assertNotSame( '2.17.0', $GLOBALS['sf_test_options']['subtleforms_version'] ?? null );
		$this->assertFalse( $this->schemasTableDelta(), 'dbDelta leaves the table alone' );
		$this->assertArrayNotHasKey( \SubtleForms\Activator::UPGRADE_LOCK, $GLOBALS['sf_test_options'], 'lock released' );

		$this->db->index_can_be_added = true;
		$this->anHourPasses();
		$this->assertTrue( \SubtleForms\Activator::maybe_upgrade( '2.17.0' ) );
		$this->assertSame( '2.17.0', $GLOBALS['sf_test_options']['subtleforms_db_version'] );
		$this->assertSame( '2.17.0', $GLOBALS['sf_test_options']['subtleforms_version'] );
		$this->assertTrue( $this->schemasTableDelta() );
		$this->assertArrayNotHasKey( \SubtleForms\Activator::UPGRADE_RETRY, $GLOBALS['sf_test_options'], 'the wait is cleared after success' );
	}

	/** Move a stored retry wait into the past. */
	private function anHourPasses(): void {
		$GLOBALS['sf_test_options'][ \SubtleForms\Activator::UPGRADE_RETRY ]['until'] = time() - 1;
	}

	/** A failed upgrade to 2.17.0. */
	private function failOnce(): void {
		$this->db->has_index          = false;
		$this->db->index_can_be_added = false;
		\SubtleForms\Activator::maybe_upgrade( '2.17.0' );
		$this->assertSame( '2.16.3', $GLOBALS['sf_test_options']['subtleforms_db_version'] );
		$GLOBALS['sf_test_dbdelta'] = array();
		$this->db->queries          = array();
	}

	public function test_after_a_failed_upgrade_the_automatic_one_waits_an_hour(): void {
		$this->failOnce();
		$wait = $GLOBALS['sf_test_options'][ \SubtleForms\Activator::UPGRADE_RETRY ];
		$this->assertSame( '2.17.0', $wait['version'] );
		$this->assertGreaterThanOrEqual( time() + 3590, $wait['until'] );

		$this->assertFalse( \SubtleForms\Activator::maybe_upgrade( '2.17.0' ), 'waits' );
		$this->assertSame( array(), $GLOBALS['sf_test_dbdelta'], 'no dbDelta while waiting' );
		$this->assertSame( array(), $this->db->queries, 'no query while waiting' );

		$this->anHourPasses();
		$this->assertTrue( \SubtleForms\Activator::maybe_upgrade( '2.17.0' ), 'tries again after the hour' );
	}

	public function test_a_newer_version_does_not_wait(): void {
		$this->failOnce();
		$this->db->index_can_be_added = true;
		$this->assertTrue( \SubtleForms\Activator::maybe_upgrade( '2.17.1' ) );
		$this->assertSame( '2.17.1', $GLOBALS['sf_test_options']['subtleforms_db_version'] );
		$this->assertArrayNotHasKey( \SubtleForms\Activator::UPGRADE_RETRY, $GLOBALS['sf_test_options'] );
	}

	public function test_activating_the_plugin_does_not_wait(): void {
		$this->failOnce();
		$this->db->index_can_be_added = true;
		$this->assertTrue( \SubtleForms\Activator::activate() );
		$this->assertSame( SUBTLEFORMS_VERSION, $GLOBALS['sf_test_options']['subtleforms_db_version'] );
		$this->assertArrayNotHasKey( \SubtleForms\Activator::UPGRADE_RETRY, $GLOBALS['sf_test_options'] );
	}

	public function test_leaving_the_table_to_the_request_with_the_lock_sets_no_wait(): void {
		$GLOBALS['sf_test_options'][ \SubtleForms\Activator::UPGRADE_LOCK ] = time() . ':other';
		$this->db->has_index = false;
		$this->assertFalse( \SubtleForms\Activator::activate() );
		$this->assertArrayNotHasKey( \SubtleForms\Activator::UPGRADE_RETRY, $GLOBALS['sf_test_options'] );
	}

	public function test_activation_without_the_lock_leaves_an_existing_schemas_table_for_the_next_admin_load(): void {
		$GLOBALS['sf_test_options'][ \SubtleForms\Activator::UPGRADE_LOCK ] = time() . ':other';
		$this->db->has_index = false;

		$this->assertFalse( \SubtleForms\Activator::activate() );

		$this->assertFalse( $this->schemasTableDelta(), 'no dbDelta on the schemas table' );
		foreach ( $this->db->queries as $sql ) {
			$this->assertStringNotContainsString( 'ADD UNIQUE KEY', $sql );
			$this->assertStringNotContainsStringIgnoringCase( 'UPDATE wp_subtleforms_form_schemas', $sql );
		}
		$this->assertSame( '2.16.3', $GLOBALS['sf_test_options']['subtleforms_db_version'], 'version not written' );
		$this->assertSame( time() . ':other', (string) $GLOBALS['sf_test_options'][ \SubtleForms\Activator::UPGRADE_LOCK ], 'the other request keeps its lock' );
	}

	public function test_activation_takes_the_lock_and_releases_it(): void {
		$this->db->has_index = false;

		$this->assertTrue( \SubtleForms\Activator::activate() );

		$this->assertSame( SUBTLEFORMS_VERSION, $GLOBALS['sf_test_options']['subtleforms_db_version'] );
		$this->assertTrue( $this->schemasTableDelta() );
		$this->assertArrayNotHasKey( \SubtleForms\Activator::UPGRADE_LOCK, $GLOBALS['sf_test_options'] );
	}

	public function test_a_new_install_without_the_index_stores_0_and_the_retry_keeps_the_new_install_defaults(): void {
		$GLOBALS['sf_test_options']   = array();
		$this->db->missing_tables     = array( 'wp_subtleforms_form_schemas' );
		$this->db->has_index          = false;
		$this->db->index_can_be_added = false;

		$this->assertFalse( \SubtleForms\Activator::activate() );
		$this->assertSame( '0', $GLOBALS['sf_test_options']['subtleforms_db_version'] );
		$this->assertFalse( \SubtleForms\Support\SpamDefaults::isFreshInstall() );
		$defaults = $GLOBALS['sf_test_options']['subtleforms_settings'];
		$this->assertTrue( $defaults['enable_honeypot'] );
		$this->assertSame( 'none', $GLOBALS['sf_test_options']['subtleforms_spam_notice'] );

		$this->db->missing_tables     = array();
		$this->db->index_can_be_added = true;
		$this->anHourPasses();
		$this->assertTrue( \SubtleForms\Activator::maybe_upgrade( '2.17.0' ) );

		$this->assertSame( '2.17.0', $GLOBALS['sf_test_options']['subtleforms_db_version'] );
		$this->assertSame( $defaults, $GLOBALS['sf_test_options']['subtleforms_settings'], 'settings unchanged by the retry' );
		$this->assertSame( 'none', $GLOBALS['sf_test_options']['subtleforms_spam_notice'], 'no existing-site notice' );
	}

	public function test_a_request_releases_only_its_own_lock(): void {
		$this->assertTrue( \SubtleForms\Activator::maybe_upgrade( '2.17.0' ) );
		// Another request took the lock in the meantime: a release by this
		// request (which no longer holds one) leaves it.
		$GLOBALS['sf_test_options'][ \SubtleForms\Activator::UPGRADE_LOCK ] = time() . ':other';
		$release = new \ReflectionMethod( \SubtleForms\Activator::class, 'release_upgrade_lock' );
		$release->setAccessible( true );
		$release->invoke( null );
		$this->assertSame( time() . ':other', (string) $GLOBALS['sf_test_options'][ \SubtleForms\Activator::UPGRADE_LOCK ] );
	}
}
