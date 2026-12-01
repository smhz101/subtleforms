<?php
// phpcs:disable -- test file.
use PHPUnit\Framework\TestCase;
use SubtleForms\Support\DefaultTexts;
use SubtleForms\Support\EmailLocale;

/**
 * Default texts stored in forms and settings, and the email locale wrapper (#246).
 */
final class DefaultTextsTest extends TestCase {

	protected function setUp(): void {
		$GLOBALS['sf_test_translations'] = array(
			'Thank you! Your submission has been received.' => 'Danke! Ihre Nachricht ist angekommen.',
			'New entry: {form_title}'                       => 'Neuer Eintrag: {form_title}',
		);
		$GLOBALS['sf_test_locale']       = 'en_US';
		$GLOBALS['sf_test_locale_log']   = array();
		$GLOBALS['sf_test_locale_stack'] = array();
	}

	protected function tearDown(): void {
		unset( $GLOBALS['sf_test_translations'], $GLOBALS['sf_test_locale'], $GLOBALS['sf_test_locale_log'], $GLOBALS['sf_test_locale_stack'] );
	}

	public function test_english_default_renders_translated(): void {
		$this->assertSame(
			'Danke! Ihre Nachricht ist angekommen.',
			DefaultTexts::render( 'success_message', 'Thank you! Your submission has been received.' )
		);
		$this->assertSame( 'Neuer Eintrag: {form_title}', DefaultTexts::render( 'email_subject', ' New entry: {form_title} ' ) );
	}

	public function test_edited_text_stays_as_typed(): void {
		$this->assertSame( 'Thanks a lot!', DefaultTexts::render( 'success_message', 'Thanks a lot!' ) );
		$this->assertSame( '', DefaultTexts::render( 'success_message', '' ) );
	}

	public function test_creation_uses_the_same_map(): void {
		$this->assertSame( 'Neuer Eintrag: {form_title}', DefaultTexts::translated( 'email_subject' ) );
		$this->assertSame( 'New entry: {form_title}', DefaultTexts::english( 'email_subject' ) );
		$this->assertSame( \SubtleForms\Support\Settings::DEFAULTS['error_message'], DefaultTexts::english( 'error_message' ) );
	}

	public function test_email_locale_switches_to_the_site_locale_and_back(): void {
		$GLOBALS['sf_test_locale'] = 'en_US';
		$seen                      = EmailLocale::run( static fn() => $GLOBALS['sf_test_locale'], 'de_DE' );
		$this->assertSame( 'de_DE', $seen );
		$this->assertSame( 'en_US', $GLOBALS['sf_test_locale'] );
	}

	public function test_email_locale_falls_back_to_get_locale_and_restores_after_an_error(): void {
		try {
			EmailLocale::run( static function () { throw new \RuntimeException( 'x' ); } );
		} catch ( \RuntimeException $e ) {
			// Expected.
		}
		$this->assertSame( array( 'en_US' ), $GLOBALS['sf_test_locale_log'] );
		$this->assertSame( 'en_US', $GLOBALS['sf_test_locale'] );
	}
}
