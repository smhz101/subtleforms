<?php
/**
 * The outline SubtleForms mark as a registered WordPress icon.
 *
 * WordPress 7.2 draws the icons of its admin menu and toolbar as outline SVGs
 * and lets plugins hand in the name of a registered icon. Older versions know
 * neither: there the menu and the toolbar keep the solid mark.
 *
 * @package SubtleForms\Admin
 * @since   2.18.0
 */

namespace SubtleForms\Admin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Registers the mark and names it.
 */
final class MarkIcon {

	/** Icon collection of the plugin. */
	public const COLLECTION = 'subtleforms';

	/** Registered name of the mark. */
	public const NAME = 'subtleforms/mark';

	/**
	 * Hook in. Core registers its collections at priority 0.
	 */
	public static function register(): void {
		add_action( 'init', array( self::class, 'add' ) );
	}

	/**
	 * Register the collection and the mark where menus can use them.
	 */
	public static function add(): void {
		// WordPress 7.1 has the registry, 7.2 the menus that draw from it.
		if ( ! function_exists( 'wp_is_valid_icon_name' )
			|| ! function_exists( 'wp_register_icon_collection' )
			|| ! function_exists( 'wp_register_icon' )
			|| '' !== self::name()
		) {
			return;
		}
		// Not public: the mark is for the admin, not for the Icon block.
		wp_register_icon_collection(
			self::COLLECTION,
			array(
				'label'  => 'Subtle Forms',
				'public' => false,
			)
		);
		wp_register_icon(
			self::NAME,
			array(
				'label'   => 'Subtle Forms',
				'content' => self::svg(),
			)
		);
	}

	/**
	 * Name of the mark, or an empty string where WordPress cannot draw it.
	 */
	public static function name(): string {
		return function_exists( 'wp_is_valid_icon_name' ) && \WP_Icons_Registry::get_instance()->is_registered( self::NAME ) ? self::NAME : '';
	}

	/**
	 * The outline mark, 24 by 24 with the line weight of the core icons. Core
	 * sets a fill on the svg element, so each path says that it has none.
	 */
	public static function svg(): string {
		$line = '<path fill="none" stroke="currentColor" stroke-width="1.5" d="%s"/>';
		return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
			. sprintf( $line, 'M7.5 3.75h9a3.75 3.75 0 0 1 3.75 3.75v9a3.75 3.75 0 0 1-3.75 3.75h-9a3.75 3.75 0 0 1-3.75-3.75v-9A3.75 3.75 0 0 1 7.5 3.75Z' )
			. sprintf( $line, 'M19.08 4.79 8.98 8.51a1.8 1.8 0 0 0 .62 3.49h4.8a1.8 1.8 0 0 1 .62 3.49L4.92 19.21' )
			. '</svg>';
	}
}
