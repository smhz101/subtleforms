<?php
// phpcs:disable -- Unit test file; not shipped in production plugin.
/**
 * The uploads privacy notice shows only when a live form has an upload field,
 * and the cached answer is dropped when forms change (issue 260).
 *
 * @package SubtleForms\Tests\Unit
 */

namespace {
if ( ! function_exists( 'delete_option' ) ) {
	function delete_option( $name ) {
		unset( $GLOBALS['sf_test_options'][ $name ] );
		return true;
	}
}
if ( ! function_exists( 'update_option' ) ) {
	function update_option( $name, $value, $autoload = null ) {
		$GLOBALS['sf_test_options'][ $name ] = $value;
		return true;
	}
}
if ( ! class_exists( 'SfUploadScopeWpdb' ) ) {
	class SfUploadScopeWpdb {
		public $prefix  = 'wp_';
		public $queries = 0;
		public $found   = null;
		public function prepare( $query, ...$args ) {
			return $query;
		}
		public function esc_like( $text ) {
			return addcslashes( $text, '_%\\' );
		}
		public function get_var( $sql ) {
			++$this->queries;
			return $this->found;
		}
	}
}
}

namespace SubtleForms\Tests\Unit {

use PHPUnit\Framework\TestCase;
use SubtleForms\Uploads\UploadsExposure;

/**
 * @runTestsInSeparateProcesses
 * @preserveGlobalState disabled
 */
final class UploadsNoticeScope260Test extends TestCase {

	private $db;

	protected function setUp(): void {
		$GLOBALS['sf_test_options'] = array();
		$this->db                   = new \SfUploadScopeWpdb();
		$GLOBALS['wpdb']            = $this->db;
	}

	public function test_hidden_with_no_upload_field(): void {
		$this->assertFalse( UploadsExposure::shouldShowNotice( UploadsExposure::EXPOSED, false, false ) );
		$this->assertFalse( UploadsExposure::hasUploadField() );
	}

	public function test_shown_after_a_published_form_gets_one(): void {
		$this->assertFalse( UploadsExposure::hasUploadField() );
		$this->db->found = '7';
		UploadsExposure::forgetUploadField();
		$this->assertTrue( UploadsExposure::hasUploadField() );
		$this->assertTrue( UploadsExposure::shouldShowNotice( UploadsExposure::EXPOSED, false, true ) );
	}

	public function test_answer_is_cached_until_forgotten(): void {
		UploadsExposure::hasUploadField();
		UploadsExposure::hasUploadField();
		$this->assertSame( 1, $this->db->queries );
		UploadsExposure::forgetUploadField();
		UploadsExposure::hasUploadField();
		$this->assertSame( 2, $this->db->queries );
	}

	public function test_hidden_when_protected_or_unknown(): void {
		$this->assertFalse( UploadsExposure::shouldShowNotice( UploadsExposure::PROTECTED, false, true ) );
		$this->assertFalse( UploadsExposure::shouldShowNotice( UploadsExposure::UNKNOWN, false, true ) );
		$this->assertFalse( UploadsExposure::shouldShowNotice( null, false, true ) );
	}

	public function test_hidden_after_dismiss(): void {
		$this->assertFalse( UploadsExposure::shouldShowNotice( UploadsExposure::EXPOSED, true, true ) );
	}

	public function test_form_changes_clear_the_cache(): void {
		$source = (string) file_get_contents( dirname( __DIR__, 2 ) . '/src/Repositories/FormsRepository.php' );
		foreach ( array( 'update', 'delete', 'trash', 'restore', 'setActiveSchemaVersion' ) as $method ) {
			$start = strpos( $source, "function {$method}(" );
			$this->assertNotFalse( $start, $method );
			$next = strpos( $source, "\n\tpublic function ", $start + 10 );
			$body = substr( $source, $start, false === $next ? null : $next - $start );
			$this->assertStringContainsString( 'UploadsExposure::forgetUploadField()', $body, $method );
		}
	}
}

}
