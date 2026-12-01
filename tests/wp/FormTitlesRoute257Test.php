<?php
// phpcs:disable -- Integration tests; not shipped in production plugin.
/**
 * GET /forms/titles: the light list the Submissions form filter reads (issue 257).
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

use SubtleForms\Repositories\FormsRepository;

final class FormTitlesRoute257Test extends TestCase {

	private function get( array $params = array() ): \WP_REST_Response {
		$request = new \WP_REST_Request( 'GET', '/subtleforms/v1/forms/titles' );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		$request->set_query_params( $params );
		return rest_do_request( $request );
	}

	private function form( string $title, string $status ): int {
		$id              = ( new FormsRepository() )->create( array( 'title' => $title, 'status' => $status ) );
		$this->formIds[] = $id;
		return $id;
	}

	/** @return array<int,array<string,mixed>> */
	private function rows( \WP_REST_Response $response ): array {
		$data = $response->get_data();
		return $data['data'] ?? $data;
	}

	public function test_a_subscriber_is_refused(): void {
		$user = self::factory_user( 'subscriber' );
		wp_set_current_user( $user );
		$this->assertSame( 403, $this->get()->get_status() );
	}

	public function test_it_returns_id_title_and_status_only_without_trashed_forms(): void {
		$this->asAdmin();
		$b = $this->form( 'Zz257 beta', 'published' );
		$a = $this->form( 'Zz257 alpha', 'draft' );
		$t = $this->form( 'Zz257 trashed', 'trash' );

		$rows = array_values( array_filter( $this->rows( $this->get() ), fn( $r ) => 0 === strpos( $r['title'], 'Zz257' ) ) );

		$this->assertSame( array( $a, $b ), array_column( $rows, 'id' ) );
		$this->assertSame( array( 'id', 'title', 'status' ), array_keys( $rows[0] ) );
		$this->assertSame( 'draft', $rows[0]['status'] );
		$this->assertNotContains( $t, array_column( $rows, 'id' ) );
	}

	public function test_search_matches_part_of_a_title(): void {
		$this->asAdmin();
		$this->form( 'Zz257 Newsletter', 'published' );
		$this->form( 'Zz257 Contact', 'published' );

		$rows = $this->rows( $this->get( array( 'search' => 'Zz257 News' ) ) );

		$this->assertSame( array( 'Zz257 Newsletter' ), array_column( $rows, 'title' ) );
	}

	private static function factory_user( string $role ): int {
		$id = wp_insert_user( array( 'user_login' => 'zz257_' . wp_generate_password( 6, false ), 'user_pass' => wp_generate_password(), 'role' => $role ) );
		return (int) $id;
	}
}
