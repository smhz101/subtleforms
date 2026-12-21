<?php
/**
 * Imported and stored rich text follows the submitted-text allowlist (#331).
 *
 * @package SubtleForms\Tests\Unit
 */

namespace SubtleForms\Tests\Unit;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use PHPUnit\Framework\TestCase;
use SubtleForms\Api\SubmissionsApi;
use SubtleForms\Tools\TransferService;

/**
 * @coversNothing
 */
final class ImportRichText331Test extends TestCase {

	private const SCHEMA = array(
		'fields' => array(
			array( 'key' => 'rich', 'type' => 'rich_text' ),
			array( 'key' => 'note', 'type' => 'textarea' ),
		),
	);

	/** @return array<string,array{0:string}> */
	public static function payloads(): array {
		$lt = '<';
		return array(
			'script' => array( $lt . 'script>alert(1)' . $lt . '/script>' ),
			'iframe' => array( $lt . 'iframe src="https://example.com">' . $lt . '/iframe>' ),
			'img'    => array( $lt . 'img src=x on' . 'error=alert(1)>' ),
			'href'   => array( $lt . 'a href="java' . 'script:alert(1)">x' . $lt . '/a>' ),
		);
	}

	private function assertSafe( string $out ): void {
		foreach ( array( 'script', 'iframe', 'img', 'onerror', 'javascript:' ) as $bad ) {
			$this->assertStringNotContainsString( $bad, strtolower( $out ) );
		}
	}

	/** @dataProvider payloads */
	public function test_import_strips_unsafe_rich_text( string $payload ): void {
		$clean = TransferService::cleanPayload( array( 'rich' => 'ok ' . $payload ), self::SCHEMA );
		$this->assertSafe( $clean['rich'] );
	}

	public function test_import_keeps_allowed_markup(): void {
		$in    = '<strong>Hi</strong> <a href="https://example.com">link</a>';
		$clean = TransferService::cleanPayload( array( 'rich' => $in ), self::SCHEMA );
		$this->assertStringContainsString( '<strong>Hi</strong>', $clean['rich'] );
		$this->assertStringContainsString( '<a href="https://example.com">link</a>', $clean['rich'] );
	}

	/** @dataProvider payloads */
	public function test_entry_output_strips_unsafe_rich_text( string $payload ): void {
		$entry = SubmissionsApi::cleanRichAnswers(
			array(
				'schema'  => self::SCHEMA,
				'payload' => array( 'rich' => '<b>x</b>' . $payload, 'note' => 'a & b' ),
			)
		);
		$this->assertSafe( $entry['payload']['rich'] );
		$this->assertStringContainsString( '<b>x</b>', $entry['payload']['rich'] );
		$this->assertSame( 'a & b', $entry['payload']['note'] );
	}

	public function test_entry_detail_calls_the_cleaner(): void {
		$src = file_get_contents( dirname( __DIR__, 2 ) . '/src/Api/SubmissionsApi.php' );
		$this->assertMatchesRegularExpression( '/function get_submission\\b.*?self::cleanRichAnswers\\( \\$submission \\);.*?AnswerFormatter::display/s', $src );
	}
}
