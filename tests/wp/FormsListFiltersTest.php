<?php
// phpcs:disable -- Integration tests; not shipped in production plugin.
/**
 * GET /forms: the type, entries and updated filters, with and without the
 * database's JSON functions.
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

use SubtleForms\Repositories\FormsRepository;
use SubtleForms\Support\DatabaseFeatures;

final class FormsListFiltersTest extends TestCase {

	/** @var int[] */
	private array $entryIds = array();

	public function tear_down(): void {
		global $wpdb;
		foreach ( $this->entryIds as $id ) {
			$wpdb->delete( $wpdb->prefix . 'subtleforms_submissions', array( 'id' => $id ) );
		}
		DatabaseFeatures::flush();
		parent::tear_down();
	}

	private function form( string $title, ?string $type = null, ?string $draftType = null, string $updated = '' ): int {
		global $wpdb;
		$id              = ( new FormsRepository() )->create( array( 'title' => "ZzFilter {$title}", 'status' => 'published' ) );
		$this->formIds[] = $id;
		$schema          = static fn( ?string $t ) => wp_json_encode( array( 'metadata' => null === $t ? array( 'name' => 'x' ) : array( 'type' => $t ) ) );
		$wpdb->update(
			$wpdb->prefix . 'subtleforms_forms',
			array(
				'config'       => $schema( $type ),
				'draft_schema' => null === $draftType ? null : $schema( $draftType ),
				'updated_at'   => $updated ?: gmdate( 'Y-m-d H:i:s' ),
			),
			array( 'id' => $id )
		);
		return $id;
	}

	private function entry( int $form, string $status, int $read = 0 ): void {
		global $wpdb;
		$wpdb->insert( $wpdb->prefix . 'subtleforms_submissions', array( 'form_id' => $form, 'status' => $status, 'is_read' => $read, 'payload' => '{}', 'created_at' => gmdate( 'Y-m-d H:i:s' ) ) );
		$this->entryIds[] = (int) $wpdb->insert_id;
	}

	private function get( array $params ): \WP_REST_Response {
		$request = new \WP_REST_Request( 'GET', '/subtleforms/v1/forms' );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		$request->set_query_params( $params + array( 'search' => 'ZzFilter', 'orderby' => 'id', 'order' => 'ASC' ) );
		return rest_do_request( $request );
	}

	private function assertForms( array $ids, array $params ): void {
		$data = $this->get( $params )->get_data();
		$this->assertSame( $ids, array_map( 'intval', array_column( $data['data'], 'id' ) ) );
		$this->assertSame( count( $ids ), (int) $data['meta']['total'] );
	}

	/** @return array<string,array{0:string}> */
	public static function engines(): array {
		return array( 'as detected' => array( '' ), 'without JSON functions' => array( '0' ) );
	}

	/** @dataProvider engines */
	public function test_type( string $json ): void {
		$this->asAdmin();
		DatabaseFeatures::flush();
		if ( '' !== $json ) {
			update_option( 'subtleforms_db_supports_json', $json );
		}
		$plain  = $this->form( 'no type' );
		$custom = $this->form( 'custom', 'payment' );
		$steps  = $this->form( 'steps', 'multi-step' );
		$old    = $this->form( 'old name', 'Sectioned' );
		$draft  = $this->form( 'draft wins', 'regular', 'conversational' );

		$this->assertForms( array( $plain, $custom ), array( 'type' => 'regular' ) );
		$this->assertForms( array( $steps, $old ), array( 'type' => 'multi-step' ) );
		$this->assertForms( array( $draft ), array( 'type' => 'conversational' ) );
		$this->assertForms( array(), array( 'type' => 'conversational', 'status' => 'draft' ) );

		$page = $this->get( array( 'type' => 'multi-step', 'per_page' => 1, 'page' => 2 ) )->get_data();
		$this->assertSame( array( $old ), array_map( 'intval', array_column( $page['data'], 'id' ) ) );
		$this->assertSame( 2, (int) $page['meta']['total'] );
	}

	public function test_entries(): void {
		$this->asAdmin();
		$new  = $this->form( 'new' );
		$read = $this->form( 'read' );
		$none = $this->form( 'none' );
		$spam = $this->form( 'spam only' );
		$this->entry( $new, 'completed' );
		$this->entry( $new, 'completed' );
		$this->entry( $new, 'completed', 1 );
		$this->entry( $read, 'completed', 1 );
		$this->entry( $spam, 'spam' );
		$this->entry( $spam, 'trash' );

		$this->assertForms( array( $new ), array( 'entries' => 'new' ) );
		$row = $this->get( array( 'entries' => 'new' ) )->get_data()['data'][0];
		$this->assertSame( array( 3, 2 ), array( (int) $row['submission_count'], (int) $row['unread_count'] ) );
		$this->assertForms( array( $none, $spam ), array( 'entries' => 'none' ) );
	}

	public function test_updated_and_filters_together(): void {
		$this->asAdmin();
		$now  = $this->form( 'now', 'multi-step' );
		$week = $this->form( 'ten days', 'multi-step', null, gmdate( 'Y-m-d H:i:s', time() - 10 * DAY_IN_SECONDS ) );
		$this->form( 'old', 'multi-step', null, gmdate( 'Y-m-d H:i:s', time() - 200 * DAY_IN_SECONDS ) );
		$other = $this->form( 'other type' );

		$this->assertForms( array( $now, $other ), array( 'updated' => '7days' ) );
		$this->assertForms( array( $now, $week ), array( 'updated' => '30days', 'type' => 'multi-step', 'entries' => 'none' ) );
	}

	public function test_an_unknown_value_is_refused(): void {
		$this->asAdmin();
		foreach ( array( 'type', 'entries', 'updated' ) as $name ) {
			$this->assertSame( 400, $this->get( array( $name => 'bogus' ) )->get_status(), $name );
		}
	}
}
