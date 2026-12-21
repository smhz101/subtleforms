<?php
// phpcs:disable -- Integration test; not shipped in production plugin.
/**
 * #330: a post without AJAX keeps plain answers for redisplay, but not
 * secret, upload or signature answers (payment types are covered in the unit test).
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

use SubtleForms\Api\ClassicResult;
use SubtleForms\Blocks\SubtleFormsBlock;

final class ClassicResultValues330Test extends TestCase {

	protected function tearDown(): void {
		unset( $_GET[ ClassicResult::QUERY ] );
		parent::tearDown();
	}

	private function form(): int {
		$f = static fn( string $key, string $type ): array => array( 'id' => $key, 'key' => $key, 'type' => $type, 'config' => array( 'label' => $key ) );
		return $this->publish(
			array(
				$f( 'name', 'text' ),
				$f( 'pw', 'password' ),
				$f( 'doc', 'file_upload' ),
				$f( 'pic', 'image_upload' ),
				$f( 'sig', 'signature' ),
				array( 'id' => 'r', 'key' => 'people', 'type' => 'repeat_container', 'children' => array( $f( 'who', 'text' ), $f( 'secret', 'password' ) ) ),
			)
		);
	}

	private function posted(): array {
		return array(
			'name'       => 'Ada',
			'pw'         => 'hunter2-secret',
			'pw_confirm' => 'hunter2-secret',
			'doc'        => 'doc-secret.pdf',
			'pic'        => 'pic-secret.png',
			'sig'        => 'data:image/png;base64,SIGSECRET',
			'people'     => array( array( 'who' => 'Bob', 'secret' => 'row-secret' ) ),
		);
	}

	public function test_a_successful_post_keeps_plain_answers_only(): void {
		$formId  = $this->form();
		$outcome = ClassicResult::outcome( 200, array( 'data' => array( 'success' => true ) ), $formId, $this->posted() );
		$token   = ClassicResult::store( $outcome );
		$stored  = wp_json_encode( get_transient( 'subtleforms_classic_' . $token ) );
		$this->assertSame( 'Ada', $outcome['values']['name'] );
		$this->assertSame( array( array( 'who' => 'Bob' ) ), $outcome['values']['people'] );
		foreach ( array( 'hunter2-secret', 'doc-secret', 'pic-secret', 'SIGSECRET', 'row-secret', 'pw_confirm' ) as $needle ) {
			$this->assertStringNotContainsString( $needle, $stored );
		}
	}

	public function test_a_failed_post_keeps_plain_answers_only_in_the_transient_and_the_page(): void {
		$formId = $this->form();
		$token  = ClassicResult::store( ClassicResult::outcome( 422, array( 'error' => array( 'message' => 'Nope' ) ), $formId, $this->posted() ) );
		$this->assertStringNotContainsString( 'hunter2-secret', wp_json_encode( get_transient( 'subtleforms_classic_' . $token ) ) );

		$_GET[ ClassicResult::QUERY ] = $token;
		$html = SubtleFormsBlock::render_block( array( 'formId' => $formId, 'ajax' => false ) );
		preg_match( '/data-classic-result="([^"]+)"/', $html, $m );
		$data = json_decode( html_entity_decode( $m[1], ENT_QUOTES ), true );
		$this->assertSame( 'Ada', $data['values']['name'] );
		foreach ( array( 'hunter2-secret', 'doc-secret', 'pic-secret', 'SIGSECRET', 'row-secret' ) as $needle ) {
			$this->assertStringNotContainsString( $needle, $html );
		}
		$this->assertArrayNotHasKey( 'pw_confirm', $data['values'] );
	}

	public function test_a_form_that_does_not_load_keeps_no_values(): void {
		$this->assertSame( array(), ClassicResult::outcome( 422, array(), 987654, $this->posted() )['values'] );
	}
}
