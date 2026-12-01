<?php
// phpcs:disable -- Unit test file; not shipped in production plugin.
/**
 * Upload field settings in the builder: the type suggestions, an empty max
 * size meaning the server limit, and old saved values unchanged (issue 234).
 *
 * @package SubtleForms\Tests\Unit
 */

namespace {
	if ( ! function_exists( 'wp_max_upload_size' ) ) {
		function wp_max_upload_size() {
			return 67108864;
		}
	}
	if ( ! function_exists( 'get_allowed_mime_types' ) ) {
		function get_allowed_mime_types() {
			return array(
				'jpg|jpeg|jpe' => 'image/jpeg',
				'png'          => 'image/png',
				'svg'          => 'image/svg+xml',
				'csv'          => 'text/csv',
				'pdf'          => 'application/pdf',
				'mp3|m4a'      => 'audio/mpeg',
				'mp4'          => 'video/mp4',
				'zip'          => 'application/zip',
				'html|htm'     => 'text/html',
				'exe'          => 'application/x-msdownload',
			);
		}
	}
}

namespace SubtleForms\Tests\Unit {

use PHPUnit\Framework\TestCase;
use SubtleForms\Uploads\Uploads;

/**
 * @runTestsInSeparateProcesses
 * @preserveGlobalState disabled
 */
final class UploadSettings234Test extends TestCase {

	private const NEVER = array( 'htm', 'html', 'shtml', 'xhtml', 'js', 'mjs', 'css', 'php', 'phtml', 'phar', 'svg', 'svgz', 'swf', 'exe', 'sh', 'bat', 'cmd', 'com', 'msi', 'jar', 'py', 'pl', 'cgi' );

	private function groups(): array {
		$out = array();
		foreach ( Uploads::typeSuggestions() as $row ) {
			$out[ $row['value'] ] = $row['key'];
		}
		return $out;
	}

	public function test_suggestions_exclude_the_never_list(): void {
		$values = array_column( Uploads::typeSuggestions(), 'value' );
		$this->assertSame( array(), array_intersect( self::NEVER, $values ) );
		$this->assertContains( 'jpeg', $values );
	}

	public function test_suggestions_are_grouped(): void {
		$g = $this->groups();
		$this->assertSame( 'images', $g['jpg'] );
		$images = array_column( Uploads::typeSuggestions(), 'image', 'value' );
		$this->assertTrue( $images['jpg'] );
		$this->assertFalse( $images['pdf'] );
		$this->assertSame( 'spreadsheets', $g['csv'] );
		$this->assertSame( 'documents', $g['pdf'] );
		$this->assertSame( 'audio', $g['mp3'] );
		$this->assertSame( 'video', $g['mp4'] );
		$this->assertSame( 'archives', $g['zip'] );
	}

	public function test_suggestions_sort_by_group_then_name(): void {
		$this->assertSame( array( 'jpe', 'jpeg', 'jpg', 'png', 'm4a', 'mp3', 'mp4', 'csv', 'zip', 'pdf' ), array_column( Uploads::typeSuggestions(), 'value' ) );
	}

	public function test_empty_max_size_is_the_server_limit(): void {
		foreach ( array( 'file_upload', 'image_upload' ) as $type ) {
			$this->assertSame( 67108864, Uploads::maxBytes( array( 'type' => $type ) ) );
			$this->assertSame( 67108864, Uploads::maxBytes( array( 'type' => $type, 'maxSize' => '' ) ) );
			$this->assertSame( 67108864, Uploads::maxBytes( array( 'type' => $type, 'maxSize' => 0 ) ) );
		}
	}

	public function test_saved_values_are_unchanged(): void {
		$this->assertSame( 10485760, Uploads::maxBytes( array( 'type' => 'file_upload', 'maxSize' => 10485760 ) ) );
		$this->assertSame( 67108864, Uploads::maxBytes( array( 'type' => 'file_upload', 'maxSize' => 999999999 ) ) );
		$this->assertSame(
			array( 'pdf', 'jpg' ),
			Uploads::allowedExtensions( array( 'type' => 'file_upload', 'allowedExtensions' => 'pdf, .JPG' ) )
		);
	}
}
}
