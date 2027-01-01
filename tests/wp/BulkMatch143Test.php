<?php

// phpcs:disable -- Integration test; not shipped in production plugin.
/**
 * #143: a bulk action can apply to every entry that matches a view, resolved
 * by the server from the same filters the list uses.
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use SubtleForms\Repositories\SubmissionsRepository;

final class BulkMatch143Test extends TestCase {

	private function bulk( array $body ): array {
		$request = new \WP_REST_Request( 'POST', '/subtleforms/v1/submissions/bulk' );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		$request->set_header( 'content-type', 'application/json' );
		$request->set_body( wp_json_encode( $body ) );
		$response = rest_do_request( $request );
		return array(
			'status' => $response->get_status(),
			'data'   => $response->get_data(),
		);
	}

	private function form(): int {
		return $this->publish( array( array( 'id' => 'n', 'key' => 'name', 'type' => 'text', 'label' => 'Name' ) ) );
	}

	public function test_match_hits_the_entries_the_list_shows_for_a_tab_and_search() {
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada' ) );
		$this->submit( $id, array( 'name' => 'Ada Two' ) );
		$this->submit( $id, array( 'name' => 'Grace' ) );
		$repo = new SubmissionsRepository();
		$ada  = $repo->findAll( array( 'form_id' => $id, 'search' => 'Ada', 'is_read' => 0 ) );
		$this->assertCount( 2, $ada );

		$this->asAdmin();
		$res = $this->bulk( array( 'match' => true, 'action' => 'read', 'form_id' => $id, 'status' => 'unread', 'search' => 'Ada' ) );
		$this->assertSame( 200, $res['status'], wp_json_encode( $res['data'] ) );
		$this->assertSame( 2, $res['data']['data']['affected'] );
		foreach ( $ada as $row ) {
			$this->assertSame( 1, (int) $repo->find( (int) $row['id'] )['is_read'] );
		}
		$this->assertCount( 1, $repo->findAll( array( 'form_id' => $id, 'is_read' => 0 ) ), 'Grace is still unread' );
	}

	public function test_trash_notices_for_a_view_are_asked_about_the_entries_it_shows() {
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada' ) );
		$this->submit( $id, array( 'name' => 'Grace' ) );
		$ada  = ( new SubmissionsRepository() )->findAll( array( 'form_id' => $id, 'search' => 'Ada' ) );
		$seen = array();
		$warn = static function ( $notices, $context ) use ( &$seen ) {
			$seen[] = $context;
			return array( 'One payment.' );
		};
		add_filter( 'subtleforms/delete/notices', $warn, 10, 2 );
		$this->asAdmin();
		$ask = function ( string $search ) use ( $id ) {
			$request = new \WP_REST_Request( 'POST', '/subtleforms/v1/delete-notices' );
			$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
			$request->set_header( 'content-type', 'application/json' );
			$request->set_body( wp_json_encode( array( 'type' => 'move_to_trash', 'match' => true, 'form_id' => $id, 'search' => $search ) ) );
			$response = rest_do_request( $request );
			$this->assertSame( 200, $response->get_status(), wp_json_encode( $response->get_data() ) );
			return $response->get_data()['data']['notices'];
		};
		$this->assertSame( array( 'One payment.' ), $ask( 'Ada' ) );
		$this->assertSame( array(), $ask( 'Nobody here' ), 'An empty view has nothing to warn about' );
		remove_filter( 'subtleforms/delete/notices', $warn, 10 );
		$this->assertCount( 1, $seen );
		$this->assertSame( 'move_to_trash', $seen[0]['type'] );
		$this->assertSame( array( (int) $ada[0]['id'] ), $seen[0]['ids'] );
	}

	public function test_ids_and_match_together_or_neither_are_refused() {
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada' ) );
		$row = ( new SubmissionsRepository() )->findAll( array( 'form_id' => $id ) )[0];
		$this->asAdmin();

		foreach ( array(
			array( 'ids' => array( (int) $row['id'] ), 'match' => true, 'action' => 'read' ),
			array( 'action' => 'read' ),
			array( 'ids' => array(), 'match' => false, 'action' => 'read' ),
		) as $body ) {
			$res = $this->bulk( $body );
			$this->assertSame( 400, $res['status'] );
			$this->assertSame( 'subtleforms_bulk_target', $res['data']['error']['code'] );
		}
	}

	public function test_match_over_the_cap_is_refused_and_changes_nothing() {
		global $wpdb;
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada' ) );
		$table = $wpdb->prefix . 'subtleforms_submissions';
		// Double the form's rows until there are more than 20,000.
		for ( $i = 0; $i < 15; $i++ ) {
			$wpdb->query( $wpdb->prepare( "INSERT INTO {$table} (form_id, schema_version, payload, meta, status, is_read, starred, created_at) SELECT form_id, schema_version, payload, meta, status, is_read, starred, created_at FROM {$table} WHERE form_id = %d", $id ) );
		}
		$this->asAdmin();
		$res = $this->bulk( array( 'match' => true, 'action' => 'read', 'form_id' => $id ) );
		$this->assertSame( 400, $res['status'] );
		$this->assertSame( 'subtleforms_bulk_too_many', $res['data']['error']['code'] );
		$this->assertSame( 0, (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$table} WHERE form_id = %d AND is_read = 1", $id ) ) );
	}

	public function test_match_over_500_entries_runs_in_batches() {
		global $wpdb;
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada' ) );
		$table = $wpdb->prefix . 'subtleforms_submissions';
		// 1 entry doubled 10 times: 1,024 entries.
		for ( $i = 0; $i < 10; $i++ ) {
			$wpdb->query( $wpdb->prepare( "INSERT INTO {$table} (form_id, schema_version, payload, meta, status, is_read, starred, created_at) SELECT form_id, schema_version, payload, meta, status, is_read, starred, created_at FROM {$table} WHERE form_id = %d", $id ) );
		}
		$this->asAdmin();
		$res = $this->bulk( array( 'match' => true, 'action' => 'star', 'form_id' => $id ) );
		$this->assertSame( 200, $res['status'], wp_json_encode( $res['data'] ) );
		$this->assertSame( 1024, $res['data']['data']['affected'] );
		$this->assertSame( 1024, (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$table} WHERE form_id = %d AND starred = 1", $id ) ) );
	}

	public function test_ids_mode_still_works_and_reports_affected() {
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada' ) );
		$row = ( new SubmissionsRepository() )->findAll( array( 'form_id' => $id ) )[0];
		$this->asAdmin();
		$res = $this->bulk( array( 'ids' => array( (int) $row['id'] ), 'action' => 'star' ) );
		$this->assertSame( 200, $res['status'] );
		$this->assertSame( 1, $res['data']['data']['affected'] );
		$this->assertSame( 1, $res['data']['data']['count'] );
	}

	public function test_a_column_action_on_1200_entries_runs_three_updates() {
		global $wpdb;
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada' ) );
		$table = $wpdb->prefix . 'subtleforms_submissions';
		// 1 entry doubled 11 times is 2,048; keep 1,200 of them.
		for ( $i = 0; $i < 11; $i++ ) {
			$wpdb->query( $wpdb->prepare( "INSERT INTO {$table} (form_id, schema_version, payload, meta, status, is_read, starred, created_at) SELECT form_id, schema_version, payload, meta, status, is_read, starred, created_at FROM {$table} WHERE form_id = %d", $id ) );
		}
		$wpdb->query( $wpdb->prepare( "DELETE FROM {$table} WHERE form_id = %d AND id NOT IN (SELECT id FROM (SELECT id FROM {$table} WHERE form_id = %d ORDER BY id ASC LIMIT 1200) keep)", $id, $id ) );

		$updates = 0;
		$count   = function ( $sql ) use ( &$updates, $table ) {
			if ( 0 === strpos( ltrim( $sql ), 'UPDATE ' . $table ) ) {
				++$updates;
			}
			return $sql;
		};
		add_filter( 'query', $count );
		$this->asAdmin();
		$res = $this->bulk( array( 'match' => true, 'action' => 'read', 'form_id' => $id ) );
		remove_filter( 'query', $count );

		$this->assertSame( 200, $res['status'], wp_json_encode( $res['data'] ) );
		$this->assertSame( 1200, $res['data']['data']['affected'] );
		$this->assertSame( 3, $updates, 'one UPDATE per batch of 500' );
		$this->assertSame( 1200, (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$table} WHERE form_id = %d AND is_read = 1", $id ) ) );
	}

	public function test_match_reads_search_like_the_list_does() {
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada Lovelace' ) );
		$this->submit( $id, array( 'name' => 'Grace Hopper' ) );
		$this->asAdmin();

		$request = new \WP_REST_Request( 'GET', '/subtleforms/v1/submissions' );
		$request->set_query_params( array( 'form_id' => $id, 'search' => 'Ada  Lovelace' ) );
		$listed = rest_do_request( $request )->get_data();
		$this->assertCount( 1, $listed['data'] );

		$res = $this->bulk( array( 'match' => true, 'action' => 'star', 'form_id' => $id, 'search' => 'Ada  Lovelace' ) );
		$this->assertSame( 200, $res['status'], wp_json_encode( $res['data'] ) );
		$this->assertSame( 1, $res['data']['data']['affected'] );
	}

	public function test_view_export_keeps_the_field_value_filter() {
		$id = $this->form();
		$this->submit( $id, array( 'name' => 'Ada Lovelace' ) );
		$this->submit( $id, array( 'name' => 'Grace Hopper' ) );
		$caps = new \SubtleForms\Support\Capabilities( array_merge( \SubtleForms\Support\Capabilities::defaults(), array( 'submissions.export' => true, 'api.read' => true, 'api.write' => true ) ) );
		$api  = new \SubtleForms\Api\SubmissionsApi( new \SubtleForms\Repositories\FormsRepository(), new SubmissionsRepository(), new \SubtleForms\Support\FeatureGate( $caps ) );
		$h    = fopen( 'php://temp', 'r+' );
		$this->assertSame( 1, $api->streamCsv( $id, array( 'field_value' => 'Ada' ), $h ) );
		fclose( $h );
	}
}
