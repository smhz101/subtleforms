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

	/** @var array[] */
	private $jobs = array();

	/** @var array */
	private $languageList = array();

	/** @var string */
	private $requestLocale = '';

	protected function setUp(): void {
		parent::setUp();
		$this->jobs = array();
		$this->requestLocale = '';
		add_filter( 'pre_schedule_event', array( $this, 'catchJob' ), 10, 2 );
		// WordPress only switches to an installed language, and reads the list once.
		$list = new \ReflectionProperty( $GLOBALS['wp_locale_switcher'], 'available_languages' );
		$list->setAccessible( true );
		$this->languageList = $list->getValue( $GLOBALS['wp_locale_switcher'] );
		$list->setValue( $GLOBALS['wp_locale_switcher'], array_merge( $this->languageList, array( 'de_DE' ) ) );
		add_filter( 'determine_locale', array( $this, 'requestLocale' ) );
		add_filter( 'subtleforms/merge_tags/value', array( $this, 'localeTag' ), 10, 2 );
	}

	protected function tearDown(): void {
		remove_filter( 'pre_schedule_event', array( $this, 'catchJob' ), 10 );
		( new \ReflectionProperty( $GLOBALS['wp_locale_switcher'], 'available_languages' ) )->setValue( $GLOBALS['wp_locale_switcher'], $this->languageList );
		remove_filter( 'determine_locale', array( $this, 'requestLocale' ) );
		remove_filter( 'subtleforms/merge_tags/value', array( $this, 'localeTag' ), 10 );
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
		// Only the submit route sees the visitor's language; switch_to_locale()
		// must still see the language the request is in.
		foreach ( debug_backtrace( DEBUG_BACKTRACE_IGNORE_ARGS, 10 ) as $frame ) {
			if ( 'submitLocale' === ( $frame['function'] ?? '' ) && '' !== $this->requestLocale ) {
				return $this->requestLocale;
			}
		}
		return $locale;
	}

	/** The email is built in the language it is sent in: {field:loc} shows which. */
	public function localeTag( $custom, $key ) {
		return 'loc' === $key ? 'LANG=' . get_locale() : $custom;
	}

	private function form(): int {
		$mail = static function ( string $id, string $to ): array {
			return array(
				'id'       => $id,
				'type'     => 'email',
				'enabled'  => true,
				'settings' => array( 'to' => $to, 'subject' => 'Hi', 'message' => '{field:loc}', 'is_html' => false ),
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
		$this->assertStringContainsString( 'LANG=de_DE', $sent['submitter']['body'] );
		$this->assertStringContainsString( 'LANG=' . get_locale(), $sent['admin']['body'] );
		$this->assertStringContainsString( '"locale":"de_DE"', $sent['meta'] );
		$this->assertSame( 'de_DE', $sent['submitter']['_ref']['submission_locale'] );
		$this->assertSame( 'de_DE', $sent['submitter']['submission_locale'], 'the resolved job keeps it for the send and retries' );
	}

	public function test_an_invalid_locale_is_ignored(): void {
		$sent = $this->send( 'de_DE; DROP' );
		$this->assertStringContainsString( 'LANG=' . get_locale(), $sent['submitter']['body'] );
		$this->assertStringNotContainsString( '"locale":', $sent['meta'] );
	}

	public function test_a_submit_in_the_site_language_stores_no_locale(): void {
		$sent = $this->send( get_locale() );
		$this->assertStringNotContainsString( '"locale":', $sent['meta'] );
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
		$this->assertStringContainsString( 'LANG=de_DE', $mails[0]['message'] );
	}
}
