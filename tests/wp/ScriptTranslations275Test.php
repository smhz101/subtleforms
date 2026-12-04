<?php
// phpcs:disable -- Integration test; not shipped in production plugin.
/**
 * 2.15.1: add-ons use the .mo fallback for their own text domain (issue 275).
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

use SubtleForms\Frontend\FrontendAssets;
use SubtleForms\Support\ScriptTranslations;

final class ScriptTranslations275Test extends TestCase {

	private const HANDLE = 'sf-addon-275-test';
	private const DOMAIN = 'sf-addon-275';

	private $dir    = '';
	private $locale = 'de_DE';

	protected function setUp(): void {
		parent::setUp();
		$this->dir = sys_get_temp_dir() . '/sf275-' . uniqid();
		mkdir( $this->dir );
		$mo = new \MO();
		$mo->add_entry( new \Translation_Entry( array( 'singular' => 'Payment settings', 'translations' => array( 'Zahlungseinstellungen' ) ) ) );
		$mo->add_entry( new \Translation_Entry( array( 'singular' => 'Other text', 'translations' => array( 'Anderer Text' ) ) ) );
		$mo->add_entry( new \Translation_Entry( array( 'singular' => 'Save', 'context' => 'button', 'translations' => array( 'Sichern' ) ) ) );
		$mo->set_header( 'Plural-Forms', 'nplurals=2; plural=n != 1;' );
		$mo->export_to_file( $this->dir . '/' . self::DOMAIN . '-de_DE.mo' );
		wp_register_script( self::HANDLE, 'https://example.com/addon.js', array(), '1', true );
		ScriptTranslations::reset();
		add_filter( 'locale', array( $this, 'locale' ) );
	}

	protected function tearDown(): void {
		unload_textdomain( self::DOMAIN );
		remove_filter( 'locale', array( $this, 'locale' ) );
		wp_deregister_script( self::HANDLE );
		array_map( 'unlink', glob( $this->dir . '/*' ) );
		rmdir( $this->dir );
		ScriptTranslations::reset();
		parent::tearDown();
	}

	public function locale(): string {
		return $this->locale;
	}

	private function inline(): string {
		return (string) implode( "\n", (array) wp_scripts()->get_data( self::HANDLE, 'before' ) );
	}

	public function test_all_entries_of_the_add_on_domain_are_sent_without_a_list(): void {
		ScriptTranslations::fallback( self::HANDLE, self::DOMAIN, $this->dir );
		$js = $this->inline();
		$this->assertStringContainsString( '"sf-addon-275"', $js );
		$this->assertStringContainsString( 'Zahlungseinstellungen', $js );
		$this->assertStringContainsString( 'Anderer Text', $js );
		$this->assertStringContainsString( 'Sichern', $js );
	}

	public function test_a_list_limits_the_msgids(): void {
		ScriptTranslations::fallback( self::HANDLE, self::DOMAIN, $this->dir, array( 'Payment settings', array( 'msgid' => 'Save', 'context' => 'button' ), 'Missing' ) );
		$js = $this->inline();
		$this->assertStringContainsString( 'Zahlungseinstellungen', $js );
		$this->assertStringContainsString( 'Sichern', $js );
		$this->assertStringNotContainsString( 'Anderer Text', $js );
	}

	public function test_a_json_file_wins(): void {
		$filter = static function () {
			return '{"locale_data":{"messages":{"":{"domain":"messages"},"Payment settings":["Aus JSON"]}}}';
		};
		add_filter( 'pre_load_script_translations', $filter );
		ScriptTranslations::fallback( self::HANDLE, self::DOMAIN, $this->dir );
		remove_filter( 'pre_load_script_translations', $filter );
		$this->assertSame( '', $this->inline() );
	}

	public function test_english_sites_get_nothing(): void {
		$this->locale = 'en_US';
		ScriptTranslations::fallback( self::HANDLE, self::DOMAIN, $this->dir );
		$this->assertSame( '', $this->inline() );
	}

	public function test_no_mo_or_unknown_handle_adds_nothing(): void {
		ScriptTranslations::fallback( self::HANDLE, 'sf-addon-none', $this->dir );
		ScriptTranslations::fallback( 'sf-not-registered', self::DOMAIN, $this->dir );
		$this->assertSame( '', $this->inline() );
	}

	public function test_a_handle_is_served_once(): void {
		ScriptTranslations::fallback( self::HANDLE, self::DOMAIN, $this->dir );
		ScriptTranslations::fallback( self::HANDLE, self::DOMAIN, $this->dir );
		$this->assertSame( 1, substr_count( $this->inline(), 'setLocaleData' ) );
	}

	public function test_frees_own_output_is_unchanged(): void {
		$file = SUBTLEFORMS_PLUGIN_DIR . 'build/frontend/strings.json';
		$old  = is_file( $file ) ? file_get_contents( $file ) : null;
		@mkdir( dirname( $file ), 0777, true );
		file_put_contents( $file, wp_json_encode( array( array( 'msgid' => 'Add field' ), array( 'msgid' => 'Not in the .mo' ) ) ) );
		$mo = new \MO();
		$mo->add_entry( new \Translation_Entry( array( 'singular' => 'Add field', 'translations' => array( 'Feld hinzufügen' ) ) ) );
		$mo->set_header( 'Plural-Forms', 'nplurals=2; plural=n != 1;' );
		$path = $this->dir . '/free.mo';
		$mo->export_to_file( $path );
		load_textdomain( 'subtleforms', $path );
		wp_register_script( 'sf-free-275-test', 'https://example.com/f.js', array(), '1', true );
		FrontendAssets::resetForTests();
		FrontendAssets::translationFallback( 'sf-free-275-test' );
		$js = (string) implode( "\n", (array) wp_scripts()->get_data( 'sf-free-275-test', 'before' ) );
		unload_textdomain( 'subtleforms' );
		wp_deregister_script( 'sf-free-275-test' );
		null === $old ? @unlink( $file ) : file_put_contents( $file, $old );
		FrontendAssets::resetForTests();
		$this->assertStringContainsString( '"domain":"subtleforms"', $js );
		$this->assertStringContainsString( 'Feld hinzuf', $js );
		$this->assertStringNotContainsString( 'Not in the .mo', $js );
	}
}
