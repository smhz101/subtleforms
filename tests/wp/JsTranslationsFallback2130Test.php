<?php
// phpcs:disable -- Integration test; not shipped in production plugin.
/**
 * 2.13.0: the admin app and the block editor script are translated from the
 * .mo when WordPress has no JSON file for them (issue 245).
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

use SubtleForms\Frontend\FrontendAssets;

final class JsTranslationsFallback2130Test extends TestCase {

	private const FILES = array(
		'subtleforms-admin'              => 'build/admin/strings.json',
		'subtleforms-block-editor-test'  => 'build/blocks/strings.json',
	);

	private $made = array();
	private $mo   = '';

	protected function setUp(): void {
		parent::setUp();
		foreach ( self::FILES as $handle => $file ) {
			$path = SUBTLEFORMS_PLUGIN_DIR . $file;
			@mkdir( dirname( $path ), 0777, true );
			$this->made[ $file ] = is_file( $path ) ? file_get_contents( $path ) : null;
			file_put_contents( $path, wp_json_encode( array( array( 'msgid' => 'Add field' ), array( 'msgid' => 'Not in the .mo' ) ) ) );
			wp_register_script( $handle, 'https://example.com/' . $handle . '.js', array(), '1', true );
		}
		FrontendAssets::resetForTests();
		add_filter( 'locale', array( $this, 'locale' ) );
		$mo = new \MO();
		$mo->add_entry( new \Translation_Entry( array( 'singular' => 'Add field', 'translations' => array( 'Feld hinzufügen' ) ) ) );
		$mo->set_header( 'Plural-Forms', 'nplurals=2; plural=n != 1;' );
		$this->mo = sys_get_temp_dir() . '/sf2130-' . uniqid() . '.mo';
		$mo->export_to_file( $this->mo );
		load_textdomain( 'subtleforms', $this->mo );
	}

	protected function tearDown(): void {
		unload_textdomain( 'subtleforms' );
		remove_filter( 'locale', array( $this, 'locale' ) );
		foreach ( $this->made as $file => $old ) {
			if ( null === $old ) {
				@unlink( SUBTLEFORMS_PLUGIN_DIR . $file );
			} else {
				file_put_contents( SUBTLEFORMS_PLUGIN_DIR . $file, $old );
			}
		}
		@unlink( $this->mo );
		foreach ( array_keys( self::FILES ) as $handle ) {
			wp_deregister_script( $handle );
		}
		FrontendAssets::resetForTests();
		parent::tearDown();
	}

	public function locale(): string {
		return 'de_DE';
	}

	private function inline( string $handle ): string {
		return (string) implode( "\n", (array) wp_scripts()->get_data( $handle, 'before' ) );
	}

	/** @dataProvider handles */
	public function test_mo_strings_reach_the_handle( string $handle, string $file ): void {
		FrontendAssets::translationFallback( $handle, $file );
		$js = $this->inline( $handle );
		$this->assertStringContainsString( 'setLocaleData', $js );
		$this->assertStringContainsString( 'Feld hinzuf', $js );
		$this->assertStringNotContainsString( 'Not in the .mo', $js );
	}

	/** @dataProvider handles */
	public function test_each_handle_is_served_once( string $handle, string $file ): void {
		FrontendAssets::translationFallback( $handle, $file );
		FrontendAssets::translationFallback( $handle, $file );
		$this->assertSame( 1, substr_count( $this->inline( $handle ), 'setLocaleData' ) );
	}

	/** @dataProvider handles */
	public function test_json_for_the_handle_skips_the_fallback( string $handle, string $file ): void {
		$json   = '{"locale_data":{"messages":{"":{"domain":"messages"},"Add field":["Aus JSON"]}}}';
		$filter = static function () use ( $json ) {
			return $json;
		};
		add_filter( 'pre_load_script_translations', $filter );
		FrontendAssets::translationFallback( $handle, $file );
		remove_filter( 'pre_load_script_translations', $filter );
		$this->assertSame( '', $this->inline( $handle ) );
	}

	public function handles(): array {
		$out = array();
		foreach ( self::FILES as $handle => $file ) {
			$out[ $handle ] = array( $handle, $file );
		}
		return $out;
	}
}
