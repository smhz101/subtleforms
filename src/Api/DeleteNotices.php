<?php

/**
 * Notices add-ons attach to the permanent delete confirms.
 *
 * @package SubtleForms\Api
 * @since   2.12.0
 */

namespace SubtleForms\Api;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class DeleteNotices {

	public const TYPES   = array( 'forms', 'entries', 'trash' );
	public const MAX_IDS = 500;

	/**
	 * Positive, unique ints from a request value, capped at MAX_IDS.
	 *
	 * @param mixed $ids Raw ids.
	 * @return int[]
	 */
	public static function cleanIds( $ids ): array {
		$clean = array();
		foreach ( (array) $ids as $id ) {
			$id = is_scalar( $id ) ? (int) $id : 0;
			if ( $id > 0 ) {
				$clean[ $id ] = $id;
			}
		}
		return array_slice( array_values( $clean ), 0, self::MAX_IDS );
	}

	/**
	 * Run the filter and keep only non-empty plain-text strings.
	 *
	 * @param string   $type   forms, entries or trash.
	 * @param int[]    $ids    Clean ids.
	 * @param int|null $formId Optional form scope.
	 * @return string[]
	 */
	public static function collect( string $type, array $ids, ?int $formId ): array {
		/**
		 * Lets an add-on warn before a permanent delete.
		 *
		 * @since 2.12.0
		 *
		 * @param string[] $notices Plain-text notices.
		 * @param array    $context type, ids and form_id.
		 */
		$notices = apply_filters(
			'subtleforms/delete/notices',
			array(),
			array(
				'type'    => $type,
				'ids'     => $ids,
				'form_id' => $formId,
			)
		);

		$out = array();
		foreach ( is_array( $notices ) ? $notices : array() as $notice ) {
			if ( is_string( $notice ) && '' !== trim( $notice ) ) {
				$out[] = $notice;
			}
		}
		return $out;
	}
}
