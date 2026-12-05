<?php
// phpcs:disable -- Integration tests; not shipped in production plugin.
/**
 * The rating prompt: who is eligible, the actions, the 3-times cap, the
 * 30-day snooze and the REST route.
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

use SubtleForms\Support\ReviewPrompt;

final class ReviewPromptTest extends TestCase {

	private $userIds = array();
	private $activatedAt;

	protected function setUp(): void {
		parent::setUp();
		$this->activatedAt = get_option( 'subtleforms_review_prompt_since', null );
		update_option( 'subtleforms_review_prompt_since', time() - 15 * DAY_IN_SECONDS );
		// Ten entries: the count the page reads is cached for the request.
		$prop = new \ReflectionProperty( \SubtleForms\Admin\AdminMenu::class, 'total' );
		$prop->setAccessible( true );
		$prop->setValue( null, 10 );
	}

	protected function tearDown(): void {
		foreach ( $this->userIds as $id ) {
			wp_delete_user( $id );
		}
		null === $this->activatedAt ? delete_option( 'subtleforms_review_prompt_since' ) : update_option( 'subtleforms_review_prompt_since', $this->activatedAt );
		$prop = new \ReflectionProperty( \SubtleForms\Admin\AdminMenu::class, 'total' );
		$prop->setAccessible( true );
		$prop->setValue( null, null );
		remove_all_filters( 'subtleforms_review_prompt_enabled' );
		parent::tearDown();
	}

	private function user( string $role = 'administrator' ): int {
		$name = 'sf_rp_' . $role . '_' . wp_generate_password( 6, false );
		$id   = (int) wp_insert_user( array( 'user_login' => $name, 'user_pass' => wp_generate_password(), 'user_email' => $name . '@example.com', 'role' => $role ) );
		$this->userIds[] = $id;
		return $id;
	}

	private function post( int $user, string $action ) {
		wp_set_current_user( $user );
		$request = new \WP_REST_Request( 'POST', '/subtleforms/v1/review-prompt' );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		$request->set_param( 'action', $action );
		return rest_do_request( $request );
	}

	private function entries( int $n ): void {
		$prop = new \ReflectionProperty( \SubtleForms\Admin\AdminMenu::class, 'total' );
		$prop->setAccessible( true );
		$prop->setValue( null, $n );
	}

	public function test_eligible_admin_sees_it(): void {
		$this->assertTrue( ReviewPrompt::should_show( $this->user() ) );
	}

	public function test_needs_manage_options(): void {
		$this->assertFalse( ReviewPrompt::should_show( $this->user( 'editor' ) ) );
	}

	public function test_needs_14_days(): void {
		update_option( 'subtleforms_review_prompt_since', time() - 13 * DAY_IN_SECONDS );
		$this->assertFalse( ReviewPrompt::should_show( $this->user() ) );
	}

	public function test_needs_10_entries(): void {
		$this->entries( 9 );
		$this->assertFalse( ReviewPrompt::should_show( $this->user() ) );
	}

	public function test_filter_turns_it_off(): void {
		add_filter( 'subtleforms_review_prompt_enabled', '__return_false' );
		$this->assertFalse( ReviewPrompt::should_show( $this->user() ) );
	}

	public function test_existing_site_gets_an_install_date_on_first_load(): void {
		delete_option( 'subtleforms_review_prompt_since' );
		$user = $this->user();
		$this->assertFalse( ReviewPrompt::should_show( $user ) );
		$this->assertEqualsWithDelta( time(), (int) get_option( 'subtleforms_review_prompt_since' ), 5 );
	}

	public function test_rate_and_done_never_show_again(): void {
		foreach ( array( 'rate', 'done' ) as $action ) {
			$user = $this->user();
			$this->assertSame( 200, $this->post( $user, $action )->get_status() );
			$this->assertSame( 'done', ReviewPrompt::state( $user )['status'] );
			$this->assertFalse( ReviewPrompt::should_show( $user ) );
		}
	}

	public function test_later_snoozes_30_days_then_shows_again(): void {
		$user = $this->user();
		$res  = $this->post( $user, 'later' );
		$this->assertSame( 200, $res->get_status() );
		$state = ReviewPrompt::state( $user );
		$this->assertSame( 'snoozed', $state['status'] );
		$this->assertSame( 1, $state['shown'] );
		$this->assertEqualsWithDelta( time() + 30 * DAY_IN_SECONDS, $state['snoozed_until'], 5 );
		$this->assertFalse( ReviewPrompt::should_show( $user ) );

		$state['snoozed_until'] = time() - 1;
		update_user_meta( $user, ReviewPrompt::META, $state );
		$this->assertTrue( ReviewPrompt::should_show( $user ) );
	}

	public function test_third_later_ends_it(): void {
		$user = $this->user();
		$this->post( $user, 'later' );
		$this->post( $user, 'later' );
		$this->assertSame( 'snoozed', ReviewPrompt::state( $user )['status'] );
		$this->post( $user, 'later' );
		$state = ReviewPrompt::state( $user );
		$this->assertSame( 'done', $state['status'] );
		$this->assertSame( 3, $state['shown'] );
		$this->assertFalse( ReviewPrompt::should_show( $user ) );
	}

	public function test_subscriber_gets_403_and_bad_action_400(): void {
		$sub = $this->user( 'subscriber' );
		$this->assertSame( 403, $this->post( $sub, 'later' )->get_status() );
		$this->assertEmpty( get_user_meta( $sub, ReviewPrompt::META, true ) );
		$this->assertSame( 400, $this->post( $this->user(), 'nope' )->get_status() );
	}

	public function test_route_needs_the_nonce(): void {
		wp_set_current_user( $this->user() );
		$request = new \WP_REST_Request( 'POST', '/subtleforms/v1/review-prompt' );
		$request->set_param( 'action', 'later' );
		$this->assertContains( rest_do_request( $request )->get_status(), array( 401, 403 ) );
	}
}
