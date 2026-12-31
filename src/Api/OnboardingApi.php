<?php

/**
 * SubtleForms Onboarding REST API
 *
 * Handles onboarding wizard, create-form wizard, and builder tour endpoints.
 *
 * @package SubtleForms\Api
 * @since   1.9.0
 */

namespace SubtleForms\Api;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use SubtleForms\Security\RateLimiter;
use WP_REST_Request;
use WP_REST_Response;

/**
 * REST API controller for onboarding & tour state.
 */
final class OnboardingApi {

	private const NAMESPACE = 'subtleforms/v1';

	/**
	 * Register REST API routes.
	 */
	public function registerRoutes(): void {
		// Onboarding
		register_rest_route(
			self::NAMESPACE,
			'/onboarding/send-test-email',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'send_test_email' ),
				'permission_callback' => array( $this, 'check_send_test_email_permission' ),
			)
		);
		register_rest_route(
			self::NAMESPACE,
			'/onboarding/dismiss',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'dismiss_onboarding' ),
				'permission_callback' => array( $this, 'check_write_permission' ),
			)
		);
		register_rest_route(
			self::NAMESPACE,
			'/onboarding/status',
			array(
				'methods'             => 'GET',
				'callback'            => array( $this, 'get_onboarding_status' ),
				'permission_callback' => array( $this, 'check_read_permission' ),
			)
		);

		// Create wizard
		register_rest_route(
			self::NAMESPACE,
			'/create-wizard/dismiss',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'dismiss_create_wizard' ),
				'permission_callback' => array( $this, 'check_write_permission' ),
			)
		);
		register_rest_route(
			self::NAMESPACE,
			'/create-wizard/status',
			array(
				'methods'             => 'GET',
				'callback'            => array( $this, 'get_create_wizard_status' ),
				'permission_callback' => array( $this, 'check_read_permission' ),
			)
		);

		// More features card on the Dashboard (dismissed per user).
		register_rest_route(
			self::NAMESPACE,
			'/more-features/dismiss',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'dismiss_more_features' ),
				'permission_callback' => array( $this, 'check_write_permission' ),
			)
		);

		// Rating prompt on the Dashboard and Forms list (state per user).
		register_rest_route(
			self::NAMESPACE,
			'/review-prompt',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'review_prompt' ),
				'permission_callback' => array( $this, 'check_write_permission' ),
				'args'                => array(
					'action' => array(
						'type'     => 'string',
						'required' => true,
						'enum'     => \SubtleForms\Support\ReviewPrompt::ACTIONS,
					),
				),
			)
		);

		// Cloudflare notice on Security & privacy (dismissed per user).
		register_rest_route(
			self::NAMESPACE,
			'/cloudflare-notice/dismiss',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'dismiss_cloudflare_notice' ),
				'permission_callback' => array( $this, 'check_write_permission' ),
			)
		);

		// Builder tour
		register_rest_route(
			self::NAMESPACE,
			'/tour/complete',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'complete_tour' ),
				'permission_callback' => array( $this, 'check_write_permission' ),
			)
		);
		register_rest_route(
			self::NAMESPACE,
			'/tour/status',
			array(
				'methods'             => 'GET',
				'callback'            => array( $this, 'get_tour_status' ),
				'permission_callback' => array( $this, 'check_read_permission' ),
			)
		);
	}

	// ── More features card ──────────────────────────────────────────────────

	/**
	 * Remember that this user dismissed the More features card. It does not
	 * come back for them.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public function dismiss_more_features( WP_REST_Request $request ): WP_REST_Response {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return ApiResponse::unauthorized( __( 'User not authenticated', 'subtleforms' ) );
		}

		update_user_meta( $user_id, \SubtleForms\Admin\AdminMenu::MORE_FEATURES_META, true );

		return ApiResponse::success( array( 'dismissed' => true ) );
	}

	/**
	 * Record what this user did with the rating prompt.
	 *
	 * @param WP_REST_Request $request Request with `action`: rate, later or done.
	 * @return WP_REST_Response The new state.
	 */
	public function review_prompt( WP_REST_Request $request ): WP_REST_Response {
		$action = (string) $request->get_param( 'action' );
		if ( ! in_array( $action, \SubtleForms\Support\ReviewPrompt::ACTIONS, true ) ) {
			return ApiResponse::bad_request( __( 'Unknown action.', 'subtleforms' ) );
		}
		return ApiResponse::success( \SubtleForms\Support\ReviewPrompt::apply( get_current_user_id(), $action ) );
	}

	/**
	 * Remember that this user dismissed the Cloudflare notice.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response
	 */
	public function dismiss_cloudflare_notice( WP_REST_Request $request ): WP_REST_Response {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return ApiResponse::unauthorized( __( 'User not authenticated', 'subtleforms' ) );
		}

		update_user_meta( $user_id, \SubtleForms\Admin\AdminMenu::CLOUDFLARE_NOTICE_META, true );

		return ApiResponse::success( array( 'dismissed' => true ) );
	}

	// ── Onboarding ──────────────────────────────────────────────────────────

	public function dismiss_onboarding( WP_REST_Request $request ): WP_REST_Response {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return ApiResponse::unauthorized( __( 'User not authenticated', 'subtleforms' ) );
		}

		update_user_meta( $user_id, 'subtleforms_onboarding_dismissed', true );

		return ApiResponse::success(
			array(
				'success' => true,
				'message' => __( 'Onboarding dismissed', 'subtleforms' ),
			)
		);
	}

	public function get_onboarding_status( WP_REST_Request $request ): WP_REST_Response {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return ApiResponse::success(
				array(
					'success'   => false,
					'dismissed' => false,
				)
			);
		}

		$dismissed = (bool) get_user_meta( $user_id, 'subtleforms_onboarding_dismissed', true );

		return ApiResponse::success(
			array(
				'success'   => true,
				'dismissed' => $dismissed,
			)
		);
	}

	public function send_test_email( WP_REST_Request $request ): WP_REST_Response {
		try {
			$settings = new \SubtleForms\Support\Settings();
			$to       = $settings->getAdminEmail();
			$sent = \SubtleForms\Support\EmailLocale::run(
				static fn() => \SubtleForms\Support\Mailer::send(
					$to,
					__( 'Subtle Forms: Test email', 'subtleforms' ),
					__( 'This is a test email sent from Subtle Forms to verify delivery to your admin email address.', 'subtleforms' )
				)
			);

			if ( $sent ) {
				return ApiResponse::success( array( 'success' => true ) );
			}

			return ApiResponse::success(
				array(
					'success' => false,
					'message' => __( 'Failed to send test email', 'subtleforms' ),
				)
			);
		} catch ( \Exception $e ) {
			return ApiResponse::server_error( $e->getMessage() );
		}
	}

	// ── Create wizard ───────────────────────────────────────────────────────

	public function dismiss_create_wizard( WP_REST_Request $request ): WP_REST_Response {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return ApiResponse::unauthorized( __( 'User not authenticated', 'subtleforms' ) );
		}

		update_user_meta( $user_id, 'subtleforms_create_wizard_dismissed', true );

		return ApiResponse::success(
			array(
				'success' => true,
				'message' => __( 'Create wizard dismissed', 'subtleforms' ),
			)
		);
	}

	public function get_create_wizard_status( WP_REST_Request $request ): WP_REST_Response {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return ApiResponse::success(
				array(
					'success'   => false,
					'dismissed' => false,
				)
			);
		}

		$dismissed = (bool) get_user_meta( $user_id, 'subtleforms_create_wizard_dismissed', true );

		return ApiResponse::success(
			array(
				'success'   => true,
				'dismissed' => $dismissed,
			)
		);
	}

	// ── Builder tour ────────────────────────────────────────────────────────

	public function complete_tour( WP_REST_Request $request ): WP_REST_Response {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return ApiResponse::unauthorized( __( 'User not authenticated', 'subtleforms' ) );
		}

		update_user_meta( $user_id, 'subtleforms_tour_completed', true );

		return ApiResponse::success(
			array(
				'success' => true,
				'message' => __( 'Tour completed', 'subtleforms' ),
			)
		);
	}

	public function get_tour_status( WP_REST_Request $request ): WP_REST_Response {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return ApiResponse::success(
				array(
					'success'   => false,
					'completed' => false,
				)
			);
		}

		$completed = (bool) get_user_meta( $user_id, 'subtleforms_tour_completed', true );

		return ApiResponse::success(
			array(
				'success'   => true,
				'completed' => $completed,
			)
		);
	}

	// ── Permissions ─────────────────────────────────────────────────────────

	public function check_read_permission( \WP_REST_Request $request ) {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new \WP_Error(
				'subtleforms_forbidden',
				__( 'You are not allowed to perform this action.', 'subtleforms' ),
				array( 'status' => 403 )
			);
		}

		$nonce = sanitize_text_field( wp_unslash( (string) $request->get_header( 'X-WP-Nonce' ) ) );
		if ( empty( $nonce ) || ! wp_verify_nonce( $nonce, 'wp_rest' ) ) {
			return new \WP_Error(
				'subtleforms_invalid_nonce',
				__( 'Security check failed. Please refresh and try again.', 'subtleforms' ),
				array( 'status' => 403 )
			);
		}

		return true;
	}

	/**
	 * Administrator-only gate for the onboarding test email.
	 *
	 * Uses manage_options (same bar as FormsApi / ApiGuards). Other onboarding
	 * write routes use the same bar, since every SubtleForms screen is admin-only.
	 *
	 * @param \WP_REST_Request $request Incoming request.
	 * @return true|\WP_Error
	 */
	public function check_send_test_email_permission( \WP_REST_Request $request ) {
		if ( ! is_user_logged_in() || ! current_user_can( 'manage_options' ) ) {
			return new \WP_Error(
				'subtleforms_forbidden',
				__( 'You are not allowed to perform this action.', 'subtleforms' ),
				array( 'status' => 403 )
			);
		}

		$nonce = sanitize_text_field( wp_unslash( (string) $request->get_header( 'X-WP-Nonce' ) ) );
		if ( empty( $nonce ) || ! wp_verify_nonce( $nonce, 'wp_rest' ) ) {
			return new \WP_Error(
				'subtleforms_invalid_nonce',
				__( 'Security check failed. Please refresh and try again.', 'subtleforms' ),
				array( 'status' => 403 )
			);
		}

		return true;
	}

	public function check_write_permission( \WP_REST_Request $request ) {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new \WP_Error(
				'subtleforms_forbidden',
				__( 'You are not allowed to perform this action.', 'subtleforms' ),
				array( 'status' => 403 )
			);
		}

		$nonce = sanitize_text_field( wp_unslash( (string) $request->get_header( 'X-WP-Nonce' ) ) );
		if ( empty( $nonce ) || ! wp_verify_nonce( $nonce, 'wp_rest' ) ) {
			return new \WP_Error(
				'subtleforms_invalid_nonce',
				__( 'Security check failed. Please refresh and try again.', 'subtleforms' ),
				array( 'status' => 403 )
			);
		}

		return true;
	}
}
