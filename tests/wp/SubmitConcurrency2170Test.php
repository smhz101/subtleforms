<?php
// phpcs:disable -- Test file; not shipped in production plugin.
namespace SubtleForms\Tests\WP;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/ScratchDatabase.php';

use SubtleForms\Activator;
use SubtleForms\Engine\EntryLock;
use SubtleForms\Engine\SpamProtection;
use SubtleForms\Repositories\FormsRepository;
use SubtleForms\Security\TokenClaims;

/**
 * Submit tokens are used once and entry limits hold when entries arrive at
 * the same moment (2.17.0).
 *
 * Every test runs in its own scratch database (ScratchDatabase). Parallel
 * submissions are separate PHP processes, each with its own connection.
 */
final class SubmitConcurrency2170Test extends \PHPUnit\Framework\TestCase {

	/** @var ScratchDatabase */
	private $scratch;

	/** @var callable[] */
	private $filters = array();

	/** @var int */
	private static $tokenSeq = 0;

	protected function setUp(): void {
		parent::setUp();
		$this->scratch = ScratchDatabase::create( $this );
		$this->scratch->enter();
		$this->assertTrue( Activator::activate(), 'new install completes' );
		wp_set_current_user( 0 );
		$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
	}

	protected function tearDown(): void {
		foreach ( $this->filters as $filter ) {
			remove_filter( 'query', $filter );
		}
		$this->scratch->drop();
		$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
		parent::tearDown();
	}

	private function addFilter( callable $filter ): void {
		$this->filters[] = $filter;
		add_filter( 'query', $filter );
	}

	private function form( array $restrictions = array(), array $moreFields = array() ): int {
		$repo   = new FormsRepository();
		$schema = array(
			'schema_version' => 1,
			'metadata'       => array( 'type' => 'regular', 'name' => 'f', 'title' => 'F' ),
			'fields'         => array_merge( array( array( 'id' => 'n', 'key' => 'name', 'type' => 'text', 'label' => 'Name' ) ), $moreFields ),
		);
		if ( $restrictions ) {
			$schema['metadata']['restrictions'] = $restrictions;
		}
		// The spam settings a new form gets in the builder, time trap included,
		// so submissions claim their token.
		$schema = SpamProtection::with_new_form_defaults( $schema );
		$id = $repo->create( array( 'title' => 'F', 'status' => 'published', 'schema' => $schema ) );
		$repo->saveSchemaVersion( $id, $schema, true );
		return $id;
	}

	private function entries( int $formId ): int {
		global $wpdb;
		return (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->prefix}subtleforms_submissions WHERE form_id = %d", $formId ) );
	}

	private function token( int $formId ): string {
		return SpamProtection::issue_token( $formId, time() - 60 - ( ++self::$tokenSeq ) );
	}

	/** A visitor's submission in this process. */
	private function submit( int $formId, ?string $token = null ): array {
		wp_set_current_user( 0 );
		$request = new \WP_REST_Request( 'POST', '/subtleforms/v1/submit' );
		$request->set_header( 'content-type', 'application/json' );
		$request->set_body( wp_json_encode( array( 'form_id' => $formId, 'data' => array( 'name' => 'Ada', 'form_rendered_at' => $token ?? $this->token( $formId ) ) ) ) );
		$response = rest_do_request( $request );
		$data     = $response->get_data();
		return array(
			'status'  => $response->get_status(),
			'message' => is_array( $data ) ? ( $data['error']['message'] ?? $data['message'] ?? $data['data']['message'] ?? null ) : null,
		);
	}

	private function lockIsFree( int $formId ): bool {
		global $wpdb;
		return '1' === (string) $wpdb->get_var( $wpdb->prepare( 'SELECT IS_FREE_LOCK(%s)', EntryLock::name( $formId ) ) );
	}

	/** @return array<int, int> status => how many */
	private function statuses( array $results ): array {
		$counts = array_count_values( array_map( static function ( $r ) {
			return (int) ( $r['status'] ?? 0 );
		}, $results ) );
		ksort( $counts );
		return $counts;
	}

	// Entry limits.

	public function test_parallel_entries_never_pass_the_entry_limit(): void {
		$form = $this->form( array( 'entryLimit' => 2 ) );
		// One visitor address per worker, so only the entry limit applies.
		$results = $this->scratch->race(
			array_map(
				static function ( $i ) use ( $form ) {
					return array( 'submit', $form, '198.51.100.' . $i, '-' );
				},
				range( 1, 6 )
			)
		);

		$this->assertSame( 2, $this->entries( $form ), wp_json_encode( $results ) );
		$this->assertSame( array( 200 => 2, 403 => 4 ), $this->statuses( $results ), wp_json_encode( $results ) );
		foreach ( $results as $result ) {
			if ( 403 === $result['status'] ) {
				$this->assertSame( 'This form has reached its maximum number of entries.', $result['message'] );
			}
		}
		$this->assertTrue( $this->lockIsFree( $form ) );
	}

	public function test_parallel_entries_from_one_visitor_stop_at_the_visitor_limit(): void {
		update_option( 'subtleforms_settings', array( 'submission_limit_enabled' => true, 'submission_limit' => 1 ) );
		$form    = $this->form();
		$results = $this->scratch->race( array_fill( 0, 5, 'submit' ), array( (string) $form, '203.0.113.9', '-' ) );

		$this->assertSame( 1, $this->entries( $form ), wp_json_encode( $results ) );
		$this->assertSame( array( 200 => 1, 403 => 4 ), $this->statuses( $results ), wp_json_encode( $results ) );
		foreach ( $results as $result ) {
			if ( 403 === $result['status'] ) {
				$this->assertSame( 'You have reached the maximum number of submissions for this form.', $result['message'] );
			}
		}
	}

	public function test_the_visitor_limit_holds_on_a_form_with_a_captcha_field(): void {
		update_option( 'subtleforms_settings', array( 'submission_limit_enabled' => true, 'submission_limit' => 1 ) );
		// A CAPTCHA field without keys is skipped, so the entries go through.
		$form    = $this->form( array(), array( array( 'id' => 'c', 'key' => 'captcha', 'type' => 'turnstile', 'label' => 'Check' ) ) );
		$results = $this->scratch->race( array_fill( 0, 5, 'submit' ), array( (string) $form, '203.0.113.10', '-' ) );

		$this->assertSame( 1, $this->entries( $form ), wp_json_encode( $results ) );
		$this->assertSame( array( 200 => 1, 403 => 4 ), $this->statuses( $results ), wp_json_encode( $results ) );
	}

	public function test_the_entry_lock_is_free_after_a_stored_a_refused_and_a_failed_entry(): void {
		$form = $this->form( array( 'entryLimit' => 1 ) );
		$this->assertSame( 200, $this->submit( $form )['status'] );
		$this->assertTrue( $this->lockIsFree( $form ), 'after a stored entry' );

		// The early check sees the limit, so the lock is not needed; make the
		// first count read zero so the refusal comes from inside the lock.
		$counts = 0;
		$this->addFilter(
			static function ( $sql ) use ( &$counts ) {
				if ( false !== strpos( $sql, 'SELECT COUNT(*)' ) && false !== strpos( $sql, 'subtleforms_submissions' ) && 1 === ++$counts ) {
					return str_replace( 'SELECT COUNT(*)', 'SELECT 0 * COUNT(*)', $sql );
				}
				return $sql;
			}
		);
		$token   = $this->token( $form );
		$refused = $this->submit( $form, $token );
		$this->assertSame( 403, $refused['status'] );
		$this->assertSame( 'This form has reached its maximum number of entries.', $refused['message'] );
		$this->assertGreaterThanOrEqual( 2, $counts, 'counted again inside the lock' );
		$this->assertTrue( $this->lockIsFree( $form ), 'after a refused entry' );
		$this->assertTrue( SpamProtection::claim_token( $token, time() - 60 ), 'the refused entry gave its token back' );

		// An insert that fails.
		$other = $this->form( array( 'entryLimit' => 5 ) );
		$this->addFilter(
			static function ( $sql ) {
				global $wpdb;
				if ( 0 === strpos( $sql, "INSERT INTO `{$wpdb->prefix}subtleforms_submissions`" ) ) {
					return str_replace( '(`form_id`', '(`no_such_column`', $sql );
				}
				return $sql;
			}
		);
		$token  = $this->token( $other );
		$failed = $this->submit( $other, $token );
		$this->assertSame( 500, $failed['status'] );
		$this->assertTrue( $this->lockIsFree( $other ), 'after a failed entry' );
		$this->assertTrue( SpamProtection::claim_token( $token, time() - 60 ), 'the failed entry gave its token back' );
	}

	public function test_a_busy_entry_lock_does_not_refuse_the_entry(): void {
		$form  = $this->form( array( 'entryLimit' => 5 ) );
		$other = ScratchDatabase::connect( $GLOBALS['wpdb']->dbname );
		$this->assertSame( '1', (string) $other->get_var( $other->prepare( 'SELECT GET_LOCK(%s, 0)', EntryLock::name( $form ) ) ) );
		try {
			$started = microtime( true );
			$result  = $this->submit( $form );
			$waited  = microtime( true ) - $started;
		} finally {
			$other->get_var( $other->prepare( 'SELECT RELEASE_LOCK(%s)', EntryLock::name( $form ) ) );
			$other->close();
		}
		$this->assertSame( 200, $result['status'], wp_json_encode( $result ) );
		$this->assertSame( 1, $this->entries( $form ) );
		$this->assertGreaterThanOrEqual( EntryLock::WAIT_SECONDS - 0.5, $waited, 'waited for the lock, then went on' );
	}

	public function test_a_form_without_limits_takes_no_lock(): void {
		$form  = $this->form();
		$other = ScratchDatabase::connect( $GLOBALS['wpdb']->dbname );
		$other->get_var( $other->prepare( 'SELECT GET_LOCK(%s, 0)', EntryLock::name( $form ) ) );
		try {
			$started = microtime( true );
			$result  = $this->submit( $form );
			$waited  = microtime( true ) - $started;
		} finally {
			$other->get_var( $other->prepare( 'SELECT RELEASE_LOCK(%s)', EntryLock::name( $form ) ) );
			$other->close();
		}
		$this->assertSame( 200, $result['status'] );
		$this->assertLessThan( 2, $waited );
	}

	public function test_the_lock_name_is_per_site_and_form_and_fits_mysql(): void {
		$name = EntryLock::name( 123 );
		$this->assertLessThanOrEqual( 64, strlen( $name ) );
		$this->assertNotSame( $name, EntryLock::name( 124 ) );
		$prefix                    = $GLOBALS['wpdb']->prefix;
		$GLOBALS['wpdb']->prefix = 'other_';
		$otherSite               = EntryLock::name( 123 );
		$GLOBALS['wpdb']->prefix = $prefix;
		$this->assertNotSame( $name, $otherSite );
	}

	// Submit tokens.

	public function test_a_token_sent_in_parallel_is_stored_once(): void {
		$form    = $this->form();
		$token   = $this->token( $form );
		$results = $this->scratch->race(
			array_map(
				static function ( $i ) use ( $form, $token ) {
					return array( 'submit', $form, '192.0.2.' . $i, $token );
				},
				range( 1, 5 )
			)
		);
		$this->assertSame( 1, $this->entries( $form ), wp_json_encode( $results ) );
		$this->assertSame( array( 200 => 5 ), $this->statuses( $results ), 'the repeats get the same reply' );
	}

	public function test_a_claim_is_one_row_that_expires_and_can_be_released(): void {
		global $wpdb;
		$table = TokenClaims::table();
		$now   = time();

		$this->assertTrue( TokenClaims::claim( md5( 'a' ), $now + 100, $now ) );
		$this->assertFalse( TokenClaims::claim( md5( 'a' ), $now + 100, $now ) );
		TokenClaims::release( md5( 'a' ) );
		$this->assertTrue( TokenClaims::claim( md5( 'a' ), $now + 100, $now ), 'released' );

		// An expired mark that is not pruned yet is taken over.
		$this->assertTrue( TokenClaims::claim( md5( 'b' ), $now - 5, $now - 100 ) );
		$this->assertTrue( TokenClaims::claim( md5( 'b' ), $now + 100, $now ) );
		$this->assertFalse( TokenClaims::claim( md5( 'b' ), $now + 100, $now ) );

		// The daily prune removes only expired marks.
		$this->assertTrue( TokenClaims::claim( md5( 'c' ), $now - 5, $now - 100 ) );
		do_action( 'subtleforms_daily_cleanup' );
		$left = $wpdb->get_col( "SELECT token_hash FROM {$table}" );
		$this->assertContains( md5( 'a' ), $left );
		$this->assertContains( md5( 'b' ), $left );
		$this->assertNotContains( md5( 'c' ), $left );
	}

	public function test_a_stale_token_is_marked_for_thirty_days(): void {
		global $wpdb;
		$token = 'stale-token';
		$now   = time();
		$this->assertTrue( SpamProtection::claim_token( $token, $now - SpamProtection::TOKEN_TTL - 10, $now ) );
		$expires = (int) $wpdb->get_var( $wpdb->prepare( 'SELECT expires_at FROM ' . TokenClaims::table() . ' WHERE token_hash = %s', md5( $token ) ) );
		$this->assertSame( $now + SpamProtection::STALE_CLAIM_TTL, $expires );
	}

	public function test_without_the_claims_table_tokens_use_the_transient(): void {
		global $wpdb;
		$wpdb->query( 'DROP TABLE ' . TokenClaims::table() );
		$token = 'no-table-token';
		$this->assertTrue( SpamProtection::claim_token( $token, time() - 60 ) );
		$this->assertFalse( SpamProtection::claim_token( $token, time() - 60 ) );
		SpamProtection::release_token( $token );
		$this->assertTrue( SpamProtection::claim_token( $token, time() - 60 ) );
	}

	public function test_a_mark_in_the_transient_still_counts_once_the_table_exists(): void {
		set_transient( 'subtleforms_tt_' . md5( 'old-mark' ), 1, 3600 );
		$this->assertFalse( SpamProtection::claim_token( 'old-mark', time() - 60 ) );
	}

	public function test_a_claims_table_that_cannot_be_created_holds_nothing_back(): void {
		global $wpdb;
		$table = TokenClaims::table();
		$wpdb->query( "DROP TABLE {$table}" );
		$this->addFilter(
			static function ( $sql ) use ( $table ) {
				return str_replace( "CREATE TABLE {$table} (", "CREATE TABLE {$table} (no_such_type_column no_such_type,", $sql );
			}
		);
		update_option( 'subtleforms_db_version', '2.16.3' );
		delete_option( Activator::UPGRADE_RETRY );

		$this->assertTrue( Activator::maybe_upgrade( '2.17.0' ) );
		$this->assertSame( '2.17.0', get_option( 'subtleforms_db_version' ), 'the version is stored' );
		$this->assertFalse( get_option( Activator::UPGRADE_RETRY ), 'no retry wait' );
		$this->assertNull( $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ), 'the table is missing' );

		// Submissions keep working, and a token is still used once.
		$form  = $this->form();
		$token = $this->token( $form );
		$this->assertSame( 200, $this->submit( $form, $token )['status'] );
		$this->assertSame( 200, $this->submit( $form, $token )['status'] );
		$this->assertSame( 1, $this->entries( $form ) );
	}

	public function test_the_claims_table_is_dropped_on_uninstall(): void {
		$table = TokenClaims::table();
		$this->assertSame( 0, strpos( $table, $GLOBALS['wpdb']->prefix . 'subtleforms_' ), 'matched by the uninstaller' );
		$isPro = new \ReflectionMethod( \SubtleForms\Support\Uninstaller::class, 'is_pro_table' );
		$isPro->setAccessible( true );
		$this->assertFalse( $isPro->invoke( null, $table ), 'not kept as a Pro table' );
	}
}
