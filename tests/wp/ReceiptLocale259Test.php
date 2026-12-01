<?php

// phpcs:disable -- Integration test; not shipped in production plugin.
/**
 * The visitor's receipt is sent in the language the form was submitted in
 * (issue 259), also when the email is built again later.
 *
 * @package SubtleForms\Tests\WP
 */

namespace SubtleForms\Tests\WP;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use SubtleForms\Async\AsyncDispatcher;

final class ReceiptLocale259Test extends TestCase {

	private const EN = 'A new entry was submitted with no answers.';

	/** @var array[] */
	private $jobs = array();

	/** @var string */
	private $requestLocale = '';

	protected function setUp(): void {
		parent::setUp();
		$this->jobs = array();
		$this->requestLocale = '';
		add_filter( 'pre_schedule_event', array( $this, 'catchJob' ), 10, 2 );
		add_filter( 'determine_locale', array( $this, 'requestLocale' ) );
		add_filter( 'gettext', array( $this, 'mark' ), 10, 3 );
	}

	protected function tearDown(): void {
		remove_filter( 'pre_schedule_event', array( $this, 'catchJob' ), 10 );
		remove_filter( 'determine_locale', array( $this, 'requestLocale' ) );
		remove_filter( 'gettext', array( $this, 'mark' ), 10 );
		parent::tearDown();
	}

	public function catchJob( $pre, $event ) {
		if ( isset( $event->hook ) && 'subtleforms_async_email' === $event->hook ) {
			$this->jobs[] = AsyncDispatcher::resolve( $event->args[0] ) + array( '_ref' => $event->args[0] );
			return true;
		}
		return $pre;
	}

	public function requestLocale( $locale ) {
		return '' !== $this->requestLocale ? $this->requestLocale : $locale;
	}

	/** Stands in for a .mo: marks the string when the active locale is German. */
	public function mark( $translation, $text, $domain ) {
		return ( 'subtleforms' === $domain && self::EN === $text && 'de_DE' === get_locale() ) ? 'DE: ' . $text : $translation;
	}

	private function form(): int {
		$mail = static function ( string $id, string $to ): array {
			return array(
				'id'       => $id,
				'type'     => 'email',
				'enabled'  => true,
				'settings' => array( 'to' => $to, 'subject' => 'Hi', 'message' => '', 'is_html' => false ),
			);
		};
		return $this->publish(
			array( array( 'key' => 'email', 'type' => 'email', 'label' => 'Email' ) ),
			array( $mail( 'admin_mail', 'owner@example.com' ), $mail( 'receipt', '{{email}}' ) )
		);
	}

	private function send( string $locale ): array {
		$this->jobs          = array();
		$this->requestLocale = $locale;
		update_option( 'subtleforms_settings', array( 'user_confirmation_enabled' => true, 'admin_notification_enabled' => true ) );
		$formId = $this->form();
		$result = $this->submit( $formId, array( 'email' => 'visitor@example.com' ) );
		$this->assertSame( 200, $result['status'], wp_json_encode( $result['data'] ) );
		$by = array();
		foreach ( $this->jobs as $job ) {
			$by[ $job['audience'] ] = $job;
		}
		$this->assertArrayHasKey( 'submitter', $by );
		$this->assertArrayHasKey( 'admin', $by );
		global $wpdb;
		$by['meta'] = (string) $wpdb->get_var( $wpdb->prepare( "SELECT meta FROM {$wpdb->prefix}subtleforms_submissions WHERE form_id = %d ORDER BY id DESC LIMIT 1", $formId ) );
		return $by;
	}

	public function test_receipt_follows_the_submit_language_and_admin_email_stays_on_the_site_language(): void {
		$sent = $this->send( 'de_DE' );
		$this->assertStringContainsString( 'DE: ' . self::EN, $sent['submitter']['body'] );
		$this->assertStringNotContainsString( 'DE: ', $sent['admin']['body'] );
		$this->assertStringContainsString( '"locale":"de_DE"', $sent['meta'] );
		$this->assertSame( 'de_DE', $sent['submitter']['submission_locale'] );
	}

	public function test_an_invalid_locale_is_ignored(): void {
		$sent = $this->send( 'de_DE; DROP' );
		$this->assertStringNotContainsString( 'DE: ', $sent['submitter']['body'] );
		$this->assertStringNotContainsString( 'locale', $sent['meta'] );
	}

	public function test_a_submit_in_the_site_language_stores_no_locale(): void {
		$sent = $this->send( get_locale() );
		$this->assertStringNotContainsString( 'locale', $sent['meta'] );
	}

	public function test_an_email_built_again_from_the_entry_keeps_the_language(): void {
		$sent = $this->send( 'de_DE' );
		$job  = $sent['submitter'];
		$ref  = $job['_ref'];
		// The stored details are gone: the entry and the reference rebuild it.
		delete_option( 'subtleforms_job_' . md5( (string) $ref['dispatch_id'] ) );
		$mails = array();
		add_filter(
			'pre_wp_mail',
			static function ( $pre, $atts ) use ( &$mails ) {
				$mails[] = $atts;
				return true;
			},
			10,
			2
		);
		AsyncDispatcher::executeEmail( $ref );
		$this->assertNotEmpty( $mails );
		$this->assertStringContainsString( 'DE: ' . self::EN, $mails[0]['message'] );
	}
}
