<?php
// phpcs:disable -- Integration test; not shipped in production plugin.
/**
 * 2.12.1: front-end texts are translated from the .mo when WordPress has no
 * JSON file for the script (issue 241).
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

use SubtleForms\Frontend\FrontendAssets;

final class JsTranslationsFallback2121Test extends TestCase {

	private $strings;
	private $locale = 'de_DE';
	private $mo = '';

	protected function setUp(): void {
		parent::setUp();
		$this->strings = SUBTLEFORMS_PLUGIN_DIR . 'build/frontend/strings.json';
		@mkdir( dirname( $this->strings ), 0777, true );
		file_put_contents(
			$this->strings,
			wp_json_encode(
				array(
					array( 'msgid' => 'Select file' ),
					array( 'msgid' => 'Drop files here or' ),
					array( 'msgid' => 'File', 'context' => 'noun' ),
					array( 'msgid' => 'Not in the .mo' ),
				)
			)
		);
		FrontendAssets::resetForTests();
		wp_register_script( 'subtleforms-frontend', 'https://example.com/frontend.js', array(), '1', true );
		add_filter( 'locale', array( $this, 'locale' ) );
		$mo = new \MO();
		$mo->add_entry( new \Translation_Entry( array( 'singular' => 'Select file', 'translations' => array( 'Datei auswählen' ) ) ) );
		$mo->add_entry( new \Translation_Entry( array( 'singular' => 'Drop files here or', 'translations' => array( 'Dateien hier ablegen oder' ) ) ) );
		$mo->add_entry( new \Translation_Entry( array( 'singular' => 'File', 'context' => 'noun', 'translations' => array( 'Datei' ) ) ) );
		$mo->set_header( 'Plural-Forms', 'nplurals=2; plural=n != 1;' );
		$this->mo = tempnam( sys_get_temp_dir(), 'sfmo' );
		$mo->export_to_file( $this->mo );
		load_textdomain( 'subtleforms', $this->mo );
	}

	protected function tearDown(): void {
		unload_textdomain( 'subtleforms' );
		remove_filter( 'locale', array( $this, 'locale' ) );
		@unlink( $this->strings );
		@unlink( $this->mo );
		wp_deregister_script( 'subtleforms-frontend' );
		FrontendAssets::resetForTests();
		parent::tearDown();
	}

	public function locale(): string {
		return $this->locale;
	}

	private function inline(): string {
		return (string) implode( "\n", (array) wp_scripts()->get_data( 'subtleforms-frontend', 'before' ) );
	}

	public function test_mo_strings_become_locale_data(): void {
		FrontendAssets::translationFallback();
		$js = $this->inline();
		$this->assertStringContainsString( 'setLocaleData', $js, 'locale=' . determine_locale() . ' admin=' . (int) is_admin() . ' registered=' . (int) wp_script_is( 'subtleforms-frontend', 'registered' ) . ' file=' . (int) is_file( $this->strings ) . ' domain=' . get_class( get_translations_for_domain( 'subtleforms' ) ) . ' mo=' . (int) filesize( $this->mo ) );
		$this->assertStringContainsString( 'Datei ausw', $js );
		$this->assertStringContainsString( 'Dateien hier ablegen oder', $js );
		$this->assertStringContainsString( '"noun\u0004File":["Datei"]', $js );
		$this->assertStringContainsString( 'plural_forms', $js );
		$this->assertStringNotContainsString( 'Not in the .mo', $js );
	}

	public function test_english_adds_nothing(): void {
		$this->locale = 'en_US';
		FrontendAssets::translationFallback();
		$this->assertSame( '', $this->inline() );
	}

	public function test_no_translations_adds_nothing(): void {
		unload_textdomain( 'subtleforms' );
		FrontendAssets::translationFallback();
		$this->assertSame( '', $this->inline() );
	}

	public function test_json_for_the_form_script_skips_the_fallback(): void {
		$json   = '{"locale_data":{"messages":{"":{"domain":"messages"},"Select file":["Aus JSON"]}}}';
		$filter = static function () use ( $json ) {
			return $json;
		};
		add_filter( 'pre_load_script_translations', $filter );
		FrontendAssets::translationFallback();
		remove_filter( 'pre_load_script_translations', $filter );
		$this->assertSame( '', $this->inline() );
	}
}
