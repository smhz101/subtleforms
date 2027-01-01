<?php

// phpcs:disable -- Integration test; not shipped in production plugin.
/**
 * Entries and forms go to the Trash first. Only something in the Trash is
 * deleted for good, whatever a saved delete_behavior says.
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use SubtleForms\Repositories\FormsRepository;
use SubtleForms\Repositories\SubmissionsRepository;

final class TrashFirstTest extends TestCase {

	/** @var mixed */
	private $savedSettings;

	protected function setUp(): void {
		parent::setUp();
		$this->savedSettings = get_option( 'subtleforms_settings', null );
		$settings            = is_array( $this->savedSettings ) ? $this->savedSettings : array();
		update_option( 'subtleforms_settings', array_merge( $settings, array( 'delete_behavior' => 'hard' ) ) );
	}

	protected function tearDown(): void {
		if ( null === $this->savedSettings ) {
			delete_option( 'subtleforms_settings' );
		} else {
			update_option( 'subtleforms_settings', $this->savedSettings );
		}
		parent::tearDown();
	}

	private function call( string $method, string $route, array $params = array() ): array {
		$this->asAdmin();
		$request = new \WP_REST_Request( $method, '/subtleforms/v1' . $route );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		if ( 'POST' === $method ) {
			$request->set_header( 'content-type', 'application/json' );
			$request->set_body( wp_json_encode( $params ) );
		} else {
			$request->set_query_params( $params );
		}
		$response = rest_do_request( $request );
		return array(
			'status' => $response->get_status(),
			'data'   => $response->get_data(),
		);
	}

	private function form(): int {
		return $this->publish( array( array( 'id' => 'n', 'key' => 'name', 'type' => 'text', 'label' => 'Name' ) ) );
	}

	private function entry( int $formId ): int {
		return ( new SubmissionsRepository() )->create( array( 'form_id' => $formId, 'payload' => array( 'name' => 'Ada' ), 'status' => 'completed' ) );
	}

	private function entryStatus( int $id ): ?string {
		$row = ( new SubmissionsRepository() )->find( $id );
		return $row ? $row['status'] : null;
	}

	private function formStatus( int $id ): ?string {
		wp_cache_flush();
		$row = ( new FormsRepository() )->find( $id );
		return $row ? $row['status'] : null;
	}

	/** A draft made through the API, as the builder makes a new form. */
	private function newDraft(): int {
		$res = $this->call(
			'POST',
			'/forms',
			array(
				'title'  => 'New draft',
				'schema' => array(
					'metadata' => array( 'type' => 'regular' ),
					'fields'   => array( array( 'id' => 'n', 'key' => 'name', 'type' => 'text', 'label' => 'Name' ) ),
				),
			)
		);
		$id              = (int) $res['data']['data']['id'];
		$this->formIds[] = $id;
		global $wpdb;
		$wpdb->update( $wpdb->prefix . 'subtleforms_forms', array( 'status' => 'draft' ), array( 'id' => $id ) );
		wp_cache_flush();
		return $id;
	}

	public function test_an_entry_goes_to_the_trash_first_and_is_deleted_from_there(): void {
		$id = $this->entry( $this->form() );

		$res = $this->call( 'DELETE', "/submissions/{$id}", array( 'force' => 1 ) );
		$this->assertSame( 200, $res['status'] );
		$this->assertTrue( $res['data']['data']['trashed'] );
		$this->assertSame( 'trash', $this->entryStatus( $id ) );

		$again = $this->call( 'DELETE', "/submissions/{$id}" );
		$this->assertSame( 200, $again['status'] );
		$this->assertTrue( $again['data']['data']['trashed'] );
		$this->assertSame( 'trash', $this->entryStatus( $id ) );

		$gone = $this->call( 'DELETE', "/submissions/{$id}", array( 'force' => 1 ) );
		$this->assertTrue( $gone['data']['data']['deleted'] );
		$this->assertNull( $this->entryStatus( $id ) );
	}

	public function test_bulk_delete_works_on_trashed_entries_only(): void {
		$formId = $this->form();
		$live   = $this->entry( $formId );
		$other  = $this->entry( $formId );

		$res = $this->call( 'POST', '/submissions/bulk', array( 'ids' => array( $live ), 'action' => 'delete' ) );
		$this->assertSame( 200, $res['status'] );
		$this->assertSame( 0, $res['data']['data']['affected'] );
		$this->assertSame( 'completed', $this->entryStatus( $live ) );

		$res = $this->call( 'POST', '/submissions/bulk', array( 'ids' => array( $live ), 'action' => 'trash' ) );
		$this->assertSame( 1, $res['data']['data']['affected'] );
		$this->assertSame( 'trash', $this->entryStatus( $live ) );

		$res = $this->call( 'POST', '/submissions/bulk', array( 'ids' => array( $live, $other ), 'action' => 'delete' ) );
		$this->assertSame( 1, $res['data']['data']['affected'] );
		$this->assertSame( array( $live ), array_map( 'intval', $res['data']['data']['updated'] ) );
		$this->assertNull( $this->entryStatus( $live ) );
		$this->assertSame( 'completed', $this->entryStatus( $other ) );
	}

	public function test_all_matching_follows_the_same_rule(): void {
		$formId = $this->form();
		$ids    = array( $this->entry( $formId ), $this->entry( $formId ) );
		$match  = array( 'match' => true, 'form_id' => $formId );

		$res = $this->call( 'POST', '/submissions/bulk', $match + array( 'action' => 'delete' ) );
		$this->assertSame( 0, $res['data']['data']['affected'] );
		$this->assertSame( 'completed', $this->entryStatus( $ids[0] ) );

		$res = $this->call( 'POST', '/submissions/bulk', $match + array( 'action' => 'trash' ) );
		$this->assertSame( 2, $res['data']['data']['affected'] );
		$this->assertSame( 'trash', $this->entryStatus( $ids[0] ) );

		$res = $this->call( 'POST', '/submissions/bulk', $match + array( 'action' => 'delete', 'status' => 'trash' ) );
		$this->assertSame( 2, $res['data']['data']['affected'] );
		$this->assertNull( $this->entryStatus( $ids[0] ) );
		$this->assertNull( $this->entryStatus( $ids[1] ) );
	}

	public function test_a_form_goes_to_the_trash_first_and_is_deleted_from_there(): void {
		$id = $this->form();

		$res = $this->call( 'DELETE', "/forms/{$id}", array( 'force' => 1 ) );
		$this->assertSame( 200, $res['status'] );
		$this->assertTrue( $res['data']['data']['trashed'] );
		$this->assertSame( 'trash', $this->formStatus( $id ) );

		$again = $this->call( 'DELETE', "/forms/{$id}" );
		$this->assertTrue( $again['data']['data']['trashed'] );
		$this->assertSame( 'trash', $this->formStatus( $id ) );

		$gone = $this->call( 'DELETE', "/forms/{$id}", array( 'force' => 1 ) );
		$this->assertTrue( $gone['data']['data']['deleted'] );
		$this->assertNull( $this->formStatus( $id ) );
	}

	public function test_discard_removes_an_unused_draft(): void {
		$id  = $this->newDraft();
		$res = $this->call( 'DELETE', "/forms/{$id}", array( 'discard' => 1 ) );
		$this->assertTrue( $res['data']['data']['deleted'] );
		$this->assertNull( $this->formStatus( $id ) );
	}

	public function test_discard_trashes_a_draft_that_was_published_before(): void {
		$id = $this->newDraft();
		( new FormsRepository() )->update( $id, array( 'status' => 'published' ) );
		( new FormsRepository() )->update( $id, array( 'status' => 'draft' ) );

		$res = $this->call( 'DELETE', "/forms/{$id}", array( 'discard' => 1 ) );
		$this->assertTrue( $res['data']['data']['trashed'] );
		$this->assertSame( 'trash', $this->formStatus( $id ) );
	}

	public function test_discard_trashes_a_draft_without_the_new_draft_mark(): void {
		$id = $this->newDraft();
		delete_transient( 'subtleforms_new_draft_' . $id );

		$res = $this->call( 'DELETE', "/forms/{$id}", array( 'discard' => 1 ) );
		$this->assertTrue( $res['data']['data']['trashed'] );
		$this->assertSame( 'trash', $this->formStatus( $id ) );
	}

	public function test_discard_moves_any_other_form_to_the_trash(): void {
		$published = $this->form();

		$withEntry = $this->newDraft();
		$entry     = $this->entry( $withEntry );
		( new SubmissionsRepository() )->trash( $entry );

		$wasLive = $this->newDraft();
		( new FormsRepository() )->saveSchemaVersion( $wasLive, ( new FormsRepository() )->getDraftSchema( $wasLive ), true );

		foreach ( array( $published, $withEntry, $wasLive ) as $id ) {
			$res = $this->call( 'DELETE', "/forms/{$id}", array( 'discard' => 1 ) );
			$this->assertTrue( $res['data']['data']['trashed'] );
			$this->assertSame( 'trash', $this->formStatus( $id ) );
		}

		// Discard does not delete from the Trash.
		$this->call( 'DELETE', "/forms/{$published}", array( 'discard' => 1 ) );
		$this->assertSame( 'trash', $this->formStatus( $published ) );
	}
}
