<?php
// phpcs:disable -- Test file; not shipped in production plugin.
namespace SubtleForms\Tests\WP;

use SubtleForms\Engine\EntryLock;

/**
 * Entry limits with an account and in preview (2.17.0). These need the
 * site's users, so they run on the (disposable) test site and remove what
 * they create.
 */
class SubmitLimitsSite2170Test extends TestCase {

	private $settingsBefore;
	private $userIds = array();

	/** @var int Makes each test token different, within the token's lifetime. */
	private static $sendSeq = 0;

	protected function setUp(): void {
		parent::setUp();
		$this->settingsBefore = get_option( 'subtleforms_settings', null );
	}

	protected function tearDown(): void {
		null === $this->settingsBefore ? delete_option( 'subtleforms_settings' ) : update_option( 'subtleforms_settings', $this->settingsBefore );
		require_once ABSPATH . 'wp-admin/includes/user.php';
		foreach ( $this->userIds as $id ) {
			wp_delete_user( $id );
		}
		$this->userIds = array();
		parent::tearDown();
	}

	private function send( int $formId, array $extra = array() ): array {
		$request = new \WP_REST_Request( 'POST', '/subtleforms/v1/submit' );
		$request->set_header( 'content-type', 'application/json' );
		$request->set_body(
			wp_json_encode(
				array_merge(
					array(
						'form_id' => $formId,
						'data'    => array(
							'name'             => 'Ada',
							'form_rendered_at' => \SubtleForms\Engine\SpamProtection::issue_token( $formId, time() - 60 - ( ++self::$sendSeq ) ),
						),
					),
					$extra
				)
			)
		);
		$response = rest_do_request( $request );
		$data     = $response->get_data();
		return array(
			'status'  => $response->get_status(),
			'message' => is_array( $data ) ? ( $data['error']['message'] ?? $data['message'] ?? null ) : null,
		);
	}

	public function test_an_entry_from_an_account_stores_the_account_with_the_entry(): void {
		global $wpdb;
		$settings = is_array( $this->settingsBefore ) ? $this->settingsBefore : array();
		update_option( 'subtleforms_settings', array_merge( $settings, array( 'submission_limit_enabled' => true, 'submission_limit' => 1 ) ) );
		$form = $this->publish( array( array( 'id' => 'n', 'key' => 'name', 'type' => 'text', 'label' => 'Name' ) ) );
		$user = self::factory_user( 'subscriber' );
		$this->userIds[] = $user;
		wp_set_current_user( $user );

		$inserts = array();
		$filter  = static function ( $sql ) use ( &$inserts, $wpdb ) {
			if ( 0 === strpos( $sql, "INSERT INTO `{$wpdb->prefix}subtleforms_submissions`" ) || 0 === strpos( $sql, "UPDATE `{$wpdb->prefix}subtleforms_submissions` SET `user_id`" ) ) {
				$inserts[] = $sql;
			}
			return $sql;
		};
		add_filter( 'query', $filter );
		try {
			$first = $this->send( $form );
		} finally {
			remove_filter( 'query', $filter );
		}

		$this->assertSame( 200, $first['status'], wp_json_encode( $first ) );
		$this->assertCount( 1, $inserts, 'one insert, no separate update' );
		$this->assertStringContainsString( '`user_id`', $inserts[0] );
		$this->assertSame( (string) $user, $wpdb->get_var( $wpdb->prepare( "SELECT user_id FROM {$wpdb->prefix}subtleforms_submissions WHERE form_id = %d", $form ) ) );

		$second = $this->send( $form );
		$this->assertSame( 403, $second['status'] );
		$this->assertSame( 'You have reached the maximum number of submissions for this form.', $second['message'] );
	}

	public function test_a_preview_does_not_wait_for_the_entry_lock(): void {
		$form = $this->publish( array( array( 'id' => 'n', 'key' => 'name', 'type' => 'text', 'label' => 'Name' ) ) );
		global $wpdb;
		$wpdb->update( $wpdb->prefix . 'subtleforms_forms', array( 'draft_schema' => wp_json_encode( array(
			'schema_version' => 1,
			'metadata'       => array( 'type' => 'regular', 'name' => 'f', 'title' => 'F', 'restrictions' => array( 'entryLimit' => 1 ) ),
			'fields'         => array( array( 'id' => 'n', 'key' => 'name', 'type' => 'text', 'label' => 'Name' ) ),
		) ) ), array( 'id' => $form ) );
		wp_cache_flush();

		$other = new \wpdb( DB_USER, DB_PASSWORD, DB_NAME, DB_HOST );
		$this->assertSame( '1', (string) $other->get_var( $other->prepare( 'SELECT GET_LOCK(%s, 0)', EntryLock::name( $form ) ) ) );
		try {
			$this->asAdmin();
			$started = microtime( true );
			$result  = $this->send( $form, array( 'preview' => true ) );
			$waited  = microtime( true ) - $started;
		} finally {
			$other->get_var( $other->prepare( 'SELECT RELEASE_LOCK(%s)', EntryLock::name( $form ) ) );
			$other->close();
		}
		$this->assertSame( 200, $result['status'], wp_json_encode( $result ) );
		$this->assertLessThan( 2, $waited, 'a preview takes no lock' );
	}
}
