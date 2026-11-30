<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use SubtleForms\Api\DeleteNotices;
use SubtleForms\Repositories\SubmissionsRepository;

/** Fake database for delete_older_than: every query reports $rows deleted. */
final class SfTestPurgeWpdb {
	public $prefix = 'wp_';
	public $rows   = 0;
	public function prepare( $query, ...$args ) {
		return $query;
	}
	public function esc_like( $text ) {
		return $text;
	}
	public function get_col( $sql ) {
		return array();
	}
	public function query( $sql ) {
		return $this->rows;
	}
}

/**
 * Pro #111: delete notices filter and the purged action.
 */
class DeleteNotices111Test extends PHPUnit\Framework\TestCase {

	protected function setUp(): void {
		unset( $GLOBALS['sf_test_filters']['subtleforms/delete/notices'] );
		$GLOBALS['sf_test_actions'] = array();
	}

	public function test_ids_become_unique_positive_ints_capped_at_500(): void {
		$this->assertSame( array( 3, 7 ), DeleteNotices::cleanIds( array( '3', 7, 0, -4, 'x', array( 1 ), 3 ) ) );
		$this->assertSame( array(), DeleteNotices::cleanIds( null ) );
		$this->assertCount( 500, DeleteNotices::cleanIds( range( 1, 800 ) ) );
	}

	public function test_filter_gets_type_ids_and_form_id(): void {
		$seen = null;
		$GLOBALS['sf_test_filters']['subtleforms/delete/notices'] = static function ( $notices, $context ) use ( &$seen ) {
			$seen = $context;
			return $notices;
		};
		DeleteNotices::collect( 'entries', array( 4, 5 ), 9 );
		$this->assertSame( array( 'type' => 'entries', 'ids' => array( 4, 5 ), 'form_id' => 9 ), $seen );
		DeleteNotices::collect( 'trash', array(), null );
		$this->assertNull( $seen['form_id'] );
	}

	public function test_no_filter_gives_no_notices(): void {
		$this->assertSame( array(), DeleteNotices::collect( 'forms', array( 1 ), null ) );
	}

	public function test_only_non_empty_strings_are_kept(): void {
		$GLOBALS['sf_test_filters']['subtleforms/delete/notices'] = static function () {
			return array( 'One payment.', '', '   ', 5, null, array( 'x' ), 'Two.' );
		};
		$this->assertSame( array( 'One payment.', 'Two.' ), DeleteNotices::collect( 'forms', array( 1 ), null ) );
		$GLOBALS['sf_test_filters']['subtleforms/delete/notices'] = static function () {
			return 'not an array';
		};
		$this->assertSame( array(), DeleteNotices::collect( 'forms', array( 1 ), null ) );
	}

	private function purge( int $rows ): void {
		$saved           = $GLOBALS['wpdb'] ?? null;
		$db              = new SfTestPurgeWpdb();
		$db->rows        = $rows;
		$GLOBALS['wpdb'] = $db;
		try {
			( new SubmissionsRepository() )->delete_older_than( 30 );
		} finally {
			$GLOBALS['wpdb'] = $saved;
		}
	}

	public function test_purged_fires_with_the_cutoff_when_rows_were_deleted(): void {
		$this->purge( 3 );
		$fired = array_values( array_filter( $GLOBALS['sf_test_actions'], static fn( $a ) => 'subtleforms/submissions/purged' === $a[0] ) );
		$this->assertCount( 1, $fired );
		$this->assertMatchesRegularExpression( '/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/', $fired[0][1][0]['before'] );
	}

	public function test_purged_does_not_fire_when_nothing_was_deleted(): void {
		$this->purge( 0 );
		$this->assertSame( array(), $GLOBALS['sf_test_actions'] );
	}
}
