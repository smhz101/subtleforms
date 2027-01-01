<?php
/**
 * The SubtleForms item in the WordPress admin bar.
 *
 * Shown on the front end and in the admin to people who can manage SubtleForms
 * entries: the mark and a bubble with the unread entries (styled like the
 * Comments bubble, absent when nothing is unread). The name is there for screen
 * readers only, except where the site uses a name of its own. Its sub items are
 * Submissions, All Forms, Add New and, while no add-on is active, the
 * Upgrade item. The count is the one the admin menu badge uses, read once per request.
 *
 * @package SubtleForms\Admin
 * @since   2.7.5
 */

namespace SubtleForms\Admin;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use SubtleForms\Support\Capabilities;

/**
 * Admin bar node.
 */
final class AdminBar {

	/** Node id. */
	public const NODE = 'subtleforms';

	/**
	 * Hook in.
	 */
	public static function register(): void {
		// Core adds Comments at priority 60; this item follows it.
		add_action( 'admin_bar_menu', array( self::class, 'add_nodes' ), 61 );
		add_action( 'wp_enqueue_scripts', array( self::class, 'enqueue_styles' ) );
		add_action( 'admin_enqueue_scripts', array( self::class, 'enqueue_styles' ) );
	}

	/**
	 * Whether the current user sees the item.
	 *
	 * @return bool
	 */
	private static function allowed(): bool {
		return is_user_logged_in() && current_user_can( ( new Capabilities() )->manage_cap() );
	}

	/**
	 * Add the item and its children.
	 *
	 * @param \WP_Admin_Bar $bar Admin bar.
	 */
	public static function add_nodes( $bar ): void {
		if ( ! $bar instanceof \WP_Admin_Bar || ! self::allowed() ) {
			return;
		}
		$unread = AdminMenu::unread_count();
		$name   = (string) ( AdminMenu::branding()['menuName'] ?? 'Subtle Forms' );

		// WordPress 7.2 and newer draws the outline mark from its name. Older
		// versions get an empty box that enqueue_styles() fills with the solid one.
		$icon  = MarkIcon::name();
		$title = '' !== $icon ? '' : '<span class="ab-icon" aria-hidden="true"></span>';
		// A brand of the site's own is not in the mark, so its name stays in view.
		$title .= '<span class="' . ( __( 'Subtle Forms', 'subtleforms' ) === $name ? 'screen-reader-text' : 'ab-label' ) . ' sf-ab-name">' . esc_html( $name ) . '</span>';
		if ( $unread > 0 ) {
			$label  = number_format_i18n( $unread );
			$title .= '<span class="ab-label awaiting-mod pending-count count-' . (int) min( $unread, 99 ) . '" aria-hidden="true">' . esc_html( $label ) . '</span>'
				. '<span class="screen-reader-text">' . esc_html(
					sprintf(
						/* translators: %s: number of unread entries. */
						_n( '%s unread entry', '%s unread entries', $unread, 'subtleforms' ),
						$label
					)
				) . '</span>';
		}

		$submissions = admin_url( 'admin.php?page=subtleforms-submissions' );
		$bar->add_node(
			array(
				'id'    => self::NODE,
				'icon'  => '' !== $icon ? $icon : false,
				'title' => $title,
				'href'  => $unread > 0 ? add_query_arg( 'tab', 'unread', $submissions ) : $submissions,
				'meta'  => array( 'class' => 'sf-admin-bar' ),
			)
		);

		$count_suffix = $unread > 0 ? ' <span class="sf-ab-count">' . esc_html( number_format_i18n( $unread ) ) . '</span>' : '';
		$bar->add_node(
			array(
				'parent' => self::NODE,
				'id'     => self::NODE . '-submissions',
				'title'  => esc_html__( 'Submissions', 'subtleforms' ) . $count_suffix,
				'href'   => $submissions,
			)
		);
		$bar->add_node(
			array(
				'parent' => self::NODE,
				'id'     => self::NODE . '-forms',
				'title'  => esc_html__( 'All Forms', 'subtleforms' ),
				'href'   => admin_url( 'admin.php?page=subtleforms-forms' ),
			)
		);
		$bar->add_node(
			array(
				'parent' => self::NODE,
				'id'     => self::NODE . '-new',
				'title'  => esc_html__( 'Add New', 'subtleforms' ),
				'href'   => admin_url( 'admin.php?page=subtleforms-new-form' ),
			)
		);
		// Last, under the same condition as the menu entry.
		if ( AdminMenu::show_upgrade_item() ) {
			$bar->add_node(
				array(
					'parent' => self::NODE,
					'id'     => self::NODE . '-upgrade',
					'title'  => '<span class="sf-ab-upgrade">' . AdminMenu::upgrade_label() . '</span>',
					'href'   => AdminMenu::upgrade_url( 'admin-bar' ),
					'meta'   => array(
						'target' => '_blank',
						'rel'    => 'noopener noreferrer',
					),
				)
			);
		}
	}

	/**
	 * Style for the mark and the bubble, on the front end and in the admin.
	 */
	public static function enqueue_styles(): void {
		if ( ! is_admin_bar_showing() || ! self::allowed() ) {
			return;
		}
		$node = '#wpadminbar #wp-admin-bar-subtleforms';
		$css  = '';
		$tall = '';
		$gap  = '0';
		if ( '' === MarkIcon::name() ) {
			$gap  = '6px';
			$mark = AdminMenu::default_menu_icon();
			// The icon box is core's: .ab-icon keeps its float, its 4px vertical padding and
			// font metrics, so it is 20 by 20 inside that padding with the same 6px gap as
			// the Comments item. The mark is a mask filled with currentColor, which core
			// colours per scheme and on hover, like the dashicons of the other items.
			$css  = $node . ' .ab-icon{width:20px;height:20px;margin-inline-end:6px;}'
				. $node . ' .ab-icon::before{content:"";display:block;position:relative;top:2px;width:20px;height:20px;background:currentColor;'
				. '-webkit-mask:url("' . $mark . '") center/contain no-repeat;mask:url("' . $mark . '") center/contain no-repeat;}';
			$tall = $node . ' .ab-icon{width:52px!important;height:46px!important;margin:0;text-align:center;}' . $node . ' .ab-icon::before{width:26px;height:26px;top:0;margin:10px auto 0;}';
		}
		$css .= $node . ' .awaiting-mod,' . $node . ' .sf-ab-count{box-sizing:border-box;border-radius:9px;background:#d63638;color:#fff;text-align:center;}'
			. $node . ' .awaiting-mod{display:inline-block;min-width:18px;height:18px;margin:7px 0 0;margin-inline-start:' . $gap . ';padding:0 5px;font-size:11px;line-height:1.6;}'
			. $node . ' .ab-label.sf-ab-name + .awaiting-mod{margin-inline-start:6px;}'
			. $node . ' .sf-ab-count{display:inline-block;min-width:18px;margin-inline-start:4px;padding:0 5px;font-size:11px;line-height:18px;}'
			// Hover and focus turn the item text blue, never the bubble.
			. '#wpadminbar:not(.mobile)>#wp-toolbar #wp-admin-bar-subtleforms:hover .awaiting-mod,#wpadminbar>#wp-toolbar #wp-admin-bar-subtleforms.hover .awaiting-mod,'
			. '#wpadminbar:not(.mobile)>#wp-toolbar #wp-admin-bar-subtleforms a:focus .awaiting-mod,#wpadminbar #wp-admin-bar-subtleforms li:hover .sf-ab-count,'
			. '#wpadminbar #wp-admin-bar-subtleforms li a:hover .sf-ab-count,#wpadminbar #wp-admin-bar-subtleforms li a:focus .sf-ab-count{color:#fff;background:#d63638;}'
			// The upgrade item: the same button as the menu entry, lime with dark
			// text, regular weight, no icon.
			. $node . ' .sf-ab-upgrade,' . $node . ' a:hover .sf-ab-upgrade,' . $node . ' a:focus .sf-ab-upgrade{display:inline-block;padding:0 10px;border-radius:4px;background:#C6F432;color:#0E0E2C;font-weight:400;line-height:22px;}'
			. $node . ' a:hover .sf-ab-upgrade,' . $node . ' a:focus .sf-ab-upgrade{background:#b4e01c;}'
			. '@media screen and (max-width:782px){' . $node . '{display:block;}' . $tall
			// Core clips toolbar labels away on small screens; the count stays.
			. $node . ' .sf-ab-name + .awaiting-mod{position:absolute;top:4px;inset-inline-start:28px;margin:0!important;clip:auto;clip-path:none;}}';
		wp_register_style( 'subtleforms-admin-bar', false, array(), SUBTLEFORMS_VERSION );
		wp_enqueue_style( 'subtleforms-admin-bar' );
		wp_add_inline_style( 'subtleforms-admin-bar', $css );
	}
}
