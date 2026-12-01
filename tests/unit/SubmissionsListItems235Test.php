<?php
/**
 * The submissions list filter add-ons use to add badges and columns (#235).
 *
 * @package SubtleForms\Tests\Unit
 */

namespace SubtleForms\Tests\Unit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use PHPUnit\Framework\TestCase;
use ReflectionMethod;
use SubtleForms\Api\SubmissionsApi;

if ( ! class_exists( 'WP_REST_Request' ) ) {
	class_alias( \stdClass::class, 'WP_REST_Request' );
}

/**
 * @coversNothing
 */
final class SubmissionsListItems235Test extends TestCase {

	protected function tearDown(): void {
		unset( $GLOBALS['sf_test_filters']['subtleforms/submissions/list_items'] );
	}

	private function run_filter( ?callable $cb ): array {
		if ( $cb ) {
			$GLOBALS['sf_test_filters']['subtleforms/submissions/list_items'] = $cb;
		}
		$api    = ( new \ReflectionClass( SubmissionsApi::class ) )->newInstanceWithoutConstructor();
		$method = new ReflectionMethod( SubmissionsApi::class, 'filterListItems' );
		$method->setAccessible( true );
		return $method->invoke( $api, array( array( 'id' => 1 ), array( 'id' => 2 ) ), new \WP_REST_Request() );
	}

	public function test_empty_addons_serialise_as_an_object(): void {
		$items = $this->run_filter( null );
		$this->assertSame( '{"id":1,"addons":{}}', json_encode( $items[0] ) );
	}

	public function test_filter_adds_data_under_addons_and_runs_once(): void {
		$calls = 0;
		$items = $this->run_filter(
			static function ( $items ) use ( &$calls ) {
				++$calls;
				foreach ( $items as $i => $item ) {
					$items[ $i ]['addons']['subtleforms-pro'] = array( 'paid' => $item['id'] );
				}
				return $items;
			}
		);
		$this->assertSame( 1, $calls );
		$this->assertSame( array( 'paid' => 2 ), $items[1]['addons']['subtleforms-pro'] );
	}

	public function test_wrong_count_or_changed_id_or_non_array_falls_back(): void {
		$bad = array(
			static function ( $items ) {
				return array_slice( $items, 0, 1 );
			},
			static function ( $items ) {
				$items[1]['id'] = 99;
				return $items;
			},
			static function () {
				return 'nope';
			},
		);
		foreach ( $bad as $cb ) {
			$items = $this->run_filter( $cb );
			$this->assertSame( array( 1, 2 ), array( $items[0]['id'], $items[1]['id'] ) );
			$this->assertIsObject( $items[0]['addons'] );
		}
	}
}

