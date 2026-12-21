<?php
/**
 * #330: answers of secret, upload, signature and payment fields are not
 * handed back to the page after a post without AJAX.
 *
 * @package SubtleForms\Tests\Unit
 */

namespace SubtleForms\Tests\Unit;

use PHPUnit\Framework\TestCase;
use SubtleForms\Api\ClassicResult;
use SubtleForms\Support\EntryValues;

final class ClassicResultRedisplay330Test extends TestCase {

	private function schema(): array {
		$f = static fn( string $key, string $type ): array => array( 'id' => $key, 'key' => $key, 'type' => $type );
		return array(
			'fields' => array(
				$f( 'name', 'text' ),
				$f( 'pw', 'password' ),
				$f( 'doc', 'file_upload' ),
				$f( 'pic', 'image_upload' ),
				$f( 'sig', 'signature' ),
				$f( 'item', 'payment_product' ),
				$f( 'card', 'payment_card' ),
				array( 'id' => 'g', 'type' => 'group', 'fields' => array( $f( 'pw2', 'password' ), $f( 'city', 'text' ) ) ),
				array( 'id' => 'r', 'key' => 'people', 'type' => 'repeat_container', 'children' => array( $f( 'who', 'text' ), $f( 'secret', 'password' ) ) ),
			),
		);
	}

	public function test_the_excluded_keys_come_from_the_field_types_with_their_confirm_twins(): void {
		$keys = EntryValues::redisplayExcludedKeys( $this->schema() );
		foreach ( array( 'pw', 'doc', 'pic', 'sig', 'item', 'card', 'pw2' ) as $key ) {
			$this->assertContains( $key, $keys );
			$this->assertContains( $key . '_confirm', $keys );
		}
		$this->assertNotContains( 'name', $keys );
		$this->assertNotContains( 'city', $keys );
		$this->assertSame( array( 'password' ), EntryValues::SECRET_TYPES, 'Emails and saves are unchanged.' );
	}

	public function test_text_answers_stay_and_the_others_go_including_inside_rows(): void {
		$out = EntryValues::withoutRedisplayExcluded(
			$this->schema(),
			array(
				'name'          => 'Ada',
				'city'          => 'London',
				'pw'            => 'hunter2',
				'pw_confirm'    => 'hunter2',
				'doc'           => 'x.pdf',
				'sig'           => 'data:image/png;base64,AAAA',
				'item'          => '3',
				'card'          => '4242',
				'pw2'           => 'pw2value',
				'pw2_confirm'   => 'pw2value',
				'people'        => array(
					array( 'who' => 'Bob', 'secret' => 'rowpw', 'secret_confirm' => 'rowpw' ),
					array( 'who' => 'Cy', 'secret' => 'rowpw2' ),
				),
			)
		);
		$this->assertSame(
			array(
				'name'   => 'Ada',
				'city'   => 'London',
				'people' => array( array( 'who' => 'Bob' ), array( 'who' => 'Cy' ) ),
			),
			$out
		);
	}

	public function test_config_keys_and_no_answer_add_on_types_are_covered(): void {
		$GLOBALS['sf_test_filters']['subtleforms/fields/no_answer_types'] = static fn() => array( 'payment_card', 'payment_summary' );
		$schema = array(
			'fields' => array(
				array( 'type' => 'text', 'key' => 'name' ),
				array( 'type' => 'password', 'key' => 'top_pw', 'config' => array( 'key' => 'posted_pw' ) ),
				array( 'type' => 'password', 'config' => array( 'key' => 'cfg_only_pw' ) ),
				array(
					'type'    => 'columns',
					'columns' => array(
						array( array( 'type' => 'payment_card', 'key' => 'col_card' ) ),
						array( 'fields' => array( array( 'type' => 'payment_summary', 'config' => array( 'key' => 'col_sum' ) ) ) ),
					),
				),
			),
		);
		$out = EntryValues::withoutRedisplayExcluded(
			$schema,
			array(
				'name'                => 'Ada',
				'top_pw'              => 'a',
				'posted_pw'           => 'b',
				'posted_pw_confirm'   => 'b',
				'cfg_only_pw'         => 'c',
				'cfg_only_pw_confirm' => 'c',
				'col_card'            => 'tok',
				'col_sum'             => '10',
			)
		);
		unset( $GLOBALS['sf_test_filters']['subtleforms/fields/no_answer_types'] );
		$this->assertSame( array( 'name' => 'Ada' ), $out );
	}

	public function test_no_schema_means_no_values_are_kept(): void {
		$outcome = ClassicResult::outcome( 422, array(), 99, array( 'name' => 'Ada', 'pw' => 'hunter2' ) );
		$this->assertSame( array(), $outcome['values'] );
	}
}
