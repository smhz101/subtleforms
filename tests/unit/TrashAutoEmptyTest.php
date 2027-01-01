<?php

// phpcs:disable -- Unit test; not shipped in production plugin.
/**
 * Emptying the entries Trash is a choice an administrator makes.
 *
 * @package SubtleForms\Tests\Unit
 */

namespace SubtleForms\Tests\Unit;

use PHPUnit\Framework\TestCase;
use SubtleForms\Privacy\PrivacyManager;
use SubtleForms\Support\Settings;

final class TrashAutoEmptyTest extends TestCase {

	protected function tearDown(): void {
		unset( $GLOBALS['sf_test_options'][ Settings::OPTION_NAME ] );
		parent::tearDown();
	}

	private function save( array $settings ): void {
		$GLOBALS['sf_test_options'][ Settings::OPTION_NAME ] = $settings;
	}

	/**
	 * @dataProvider savedSettings
	 */
	public function test_the_saved_choice_decides( array $saved, bool $expected ): void {
		$this->save( $saved );
		$settings = new Settings();

		$this->assertSame( $expected, $settings->emptiesTrashAutomatically() );
		$this->assertSame( $expected, $settings->getAll()['entries_trash_auto_empty'] );
	}

	public static function savedSettings(): array {
		return array(
			'never saved'       => array( array(), false ),
			'saved 30 days'     => array( array( 'entries_trash_days' => 30 ), false ),
			'saved 14 days'     => array( array( 'entries_trash_days' => 14 ), true ),
			'turned on'         => array( array( 'entries_trash_auto_empty' => true ), true ),
			'turned off, at 14' => array( array( 'entries_trash_auto_empty' => false, 'entries_trash_days' => 14 ), false ),
		);
	}

	private function repository() {
		return new class() {
			public $emptied  = array();
			public $retained = array();

			public function emptyTrash( int $days ): int {
				$this->emptied[] = $days;
				return 0;
			}

			public function delete_older_than( int $days ): int {
				$this->retained[] = $days;
				return 0;
			}
		};
	}

	public function test_cron_leaves_the_trash_alone_when_off_and_still_applies_retention(): void {
		$this->save( array( 'data_retention_days' => 90 ) );
		$repo = $this->repository();

		( new PrivacyManager( new Settings(), $repo ) )->cleanup_old_submissions();

		$this->assertSame( array(), $repo->emptied );
		$this->assertSame( array( 90 ), $repo->retained );
	}

	public function test_cron_empties_the_trash_after_the_chosen_days_when_on(): void {
		$this->save( array( 'entries_trash_auto_empty' => true, 'entries_trash_days' => 14 ) );
		$repo = $this->repository();

		( new PrivacyManager( new Settings(), $repo ) )->cleanup_old_submissions();

		$this->assertSame( array( 14 ), $repo->emptied );
		$this->assertSame( array(), $repo->retained );
	}
}
