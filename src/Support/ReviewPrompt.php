<?php
/**
 * The once-in-a-while ask for a WordPress.org rating.
 *
 * Shown to a user who can manage options, 14 days after install, once the
 * site has 10 entries. Per-user state lives in user meta. Nothing is sent
 * anywhere.
 *
 * @package SubtleForms\Support
 */

namespace SubtleForms\Support;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Eligibility and per-user state of the rating prompt.
 */
final class ReviewPrompt {

	public const META = 'subtleforms_review_prompt';

	public const MIN_DAYS = 14;

	public const MIN_ENTRIES = 10;

	public const SNOOZE_DAYS = 30;

	public const MAX_SNOOZES = 3;

	public const ACTIONS = array( 'rate', 'later', 'done' );

	public const SINCE_OPTION = 'subtleforms_review_prompt_since';

	/**
	 * When the 14 days start: the first time this code ran on the site. It has
	 * its own option, so a reactivation does not reset it, and a site that
	 * updates from an older version waits 14 days from the update.
	 *
	 * @return int Unix time.
	 */
	public static function installed_at(): int {
		$at = (int) get_option( self::SINCE_OPTION, 0 );
		if ( $at <= 0 ) {
			$at = time();
			update_option( self::SINCE_OPTION, $at, false );
		}
		return $at;
	}

	/**
	 * A user's stored state.
	 *
	 * @param int $user_id User.
	 * @return array{status:string,snoozed_until:int,shown:int}
	 */
	public static function state( int $user_id ): array {
		$raw = $user_id > 0 ? get_user_meta( $user_id, self::META, true ) : array();
		$raw = is_array( $raw ) ? $raw : array();
		$status = isset( $raw['status'] ) && in_array( $raw['status'], array( 'new', 'snoozed', 'done' ), true ) ? $raw['status'] : 'new';
		return array(
			'status'        => $status,
			'snoozed_until' => (int) ( $raw['snoozed_until'] ?? 0 ),
			'shown'         => (int) ( $raw['shown'] ?? 0 ),
		);
	}

	/**
	 * Whether the current user is shown the prompt.
	 *
	 * @param int|null $user_id User; the current user when omitted.
	 * @return bool
	 */
	public static function should_show( ?int $user_id = null ): bool {
		$user_id = $user_id ?? get_current_user_id();
		if ( $user_id <= 0 || ! user_can( $user_id, 'manage_options' ) ) {
			return false;
		}
		/**
		 * Turn the rating prompt off for this site.
		 *
		 * @param bool $enabled Default true.
		 */
		if ( ! apply_filters( 'subtleforms_review_prompt_enabled', true ) ) {
			return false;
		}
		$state = self::state( $user_id );
		if ( 'done' === $state['status'] || ( 'snoozed' === $state['status'] && time() < $state['snoozed_until'] ) ) {
			return false;
		}
		if ( time() - self::installed_at() < self::MIN_DAYS * DAY_IN_SECONDS ) {
			return false;
		}
		return \SubtleForms\Admin\AdminMenu::total_count() >= self::MIN_ENTRIES;
	}

	/**
	 * Record an action for a user.
	 *
	 * @param int    $user_id User.
	 * @param string $action  rate, later or done.
	 * @return array{status:string,snoozed_until:int,shown:int} The new state.
	 */
	public static function apply( int $user_id, string $action ): array {
		$state = self::state( $user_id );
		if ( 'later' === $action ) {
			$state['shown']++;
			if ( $state['shown'] >= self::MAX_SNOOZES ) {
				$state['status']        = 'done';
				$state['snoozed_until'] = 0;
			} else {
				$state['status']        = 'snoozed';
				$state['snoozed_until'] = time() + self::SNOOZE_DAYS * DAY_IN_SECONDS;
			}
		} else {
			$state['status']        = 'done';
			$state['snoozed_until'] = 0;
		}
		update_user_meta( $user_id, self::META, $state );
		return $state;
	}
}
