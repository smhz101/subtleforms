<?php

declare(strict_types=1);

namespace SubtleForms\Engine\Actions;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

use SubtleForms\Contracts\ActionInterface;
use SubtleForms\Engine\SubmissionContext;

use SubtleForms\Support\Logger;
final class EmailAction implements ActionInterface {

	public function id(): string {
		return 'email';
	}

	public function label(): string {
		return __( 'Send email', 'subtleforms' );
	}

	public function validate(): bool {
		return true;
	}

	public function handle( SubmissionContext $context ): void {
		$settings = $context->getMeta( 'current_step_settings', array() );
		$settings = is_array( $settings ) ? $settings : array();
		// The visitor's receipt uses the language the form was submitted in when
		// it is known, every other email the site language (2.13.0).
		$locale = 'submitter' === $this->audience( $settings['to'] ?? '' ) ? $context->getMeta( 'submission_locale' ) : null;
		\SubtleForms\Support\EmailLocale::run( fn() => $this->deliver( $context ), is_string( $locale ) ? $locale : null );
	}

	/**
	 * Build and queue the email (runs in the email locale).
	 *
	 * @param SubmissionContext $context Submission context.
	 */
	private function deliver( SubmissionContext $context ): void {
		$settings = $context->getMeta( 'current_step_settings', array() );
		if ( ! is_array( $settings ) ) {
			$settings = array();
		}

		// Site-wide switches (Settings, Email). Off means this audience is not sent.
		$global = get_option( 'subtleforms_settings', array() );
		if ( ! is_array( $global ) ) {
			$global = array();
		}
		$audience = $this->audience( $settings['to'] ?? '' );
		if ( ! self::audienceAllowed( $audience, $global ) ) {
			$skips   = $context->getMeta( 'action_skips', array() );
			$skips   = is_array( $skips ) ? $skips : array();
			$skips[] = 'submitter' === $audience
				? array(
					'action'  => 'email',
					'reason'  => 'submitter_emails_off',
					'message' => __( 'Submitter emails are turned off in Settings, Email.', 'subtleforms' ),
				)
				: array(
					'action'  => 'email',
					'reason'  => 'admin_emails_off',
					'message' => __( 'Admin notifications are turned off in Settings, Email.', 'subtleforms' ),
				);
			$context->setMeta( 'action_skips', $skips );
			return;
		}

		$to      = $settings['to'] ?? null;
		$subject = \SubtleForms\Support\DefaultTexts::render( 'email_subject', $settings['subject'] ?? \SubtleForms\Support\DefaultTexts::translated( 'email_subject_blank' ) );
		$body    = $settings['body'] ?? $settings['message'] ?? '';
		$headers = $settings['headers'] ?? array();

		// Replace {{field}} placeholders with actual values
		$payload = $context->payload;
		$schema  = $context->getMeta( 'form_schema' );
		$schema  = is_array( $schema ) ? $schema : array();
		$isHtml  = $this->is_html( $settings, $headers );

		// Passwords never go out by email (2.2.1).
		foreach ( \SubtleForms\Support\EntryValues::secretKeys( $schema ) as $secretKey ) {
			unset( $payload[ $secretKey ] );
		}

		// Answers as text (recipient, subject, plain emails) or escaped HTML
		// with line breaks kept (HTML email bodies), through the one answer
		// formatter. Uploaded files read as "name (download link)" (2.1).
		$displayExtra  = array(
			'submission_id' => (int) $context->getMeta( 'submission_id', 0 ),
			'links'         => true,
		);
		$display     = \SubtleForms\Support\AnswerFormatter::context( $schema, $displayExtra );
		$textPayload = $this->format_answers( $payload, $schema, false, $display );
		$bodyPayload = $isHtml ? $this->format_answers( $payload, $schema, true, $display ) : $textPayload;

		// Merge tags (2.3): {all_fields}, {field:key}, {form_title},
		// {entry_id}, {site_name}, {admin_email}, {date}, in single or double
		// braces. A message left empty sends every answer.
		$mergeContext = array(
			'fields'     => \SubtleForms\Support\FieldMapper::fields( $schema ),
			'form_title' => (string) ( $schema['metadata']['title'] ?? '' ),
			'entry_id'   => (int) $context->getMeta( 'submission_id', 0 ),
		);
		if ( ! is_string( $body ) || trim( $body ) === '' ) {
			$body = '{all_fields}';
		}

		// A recipient may use an Email field's answer, never a free-text one: a
		// visitor could otherwise type any address into a text box and have
		// the site send mail to it.
		$recipientAnswers = self::recipientAnswers( $textPayload, $schema );
		$to      = is_string( $to ) ? \SubtleForms\Support\MergeTags::render( $to, array( 'answers' => $recipientAnswers ) + $mergeContext, false ) : $to;
		$subject = is_string( $subject ) ? \SubtleForms\Support\MergeTags::render( $subject, array( 'answers' => $textPayload, 'raw' => $payload ) + $mergeContext, false ) : $subject;
		// A subject is one line, whatever the answers merged into it hold.
		$subject = is_string( $subject ) ? trim( (string) preg_replace( '/[\r\n]+/', ' ', $subject ) ) : $subject;
		// An HTML email keeps the line breaks typed into the message itself.
		if ( $isHtml && ! preg_match( '/<(p|br|div|table|ul|ol|h[1-6])\b/i', (string) $body ) ) {
			$body = nl2br( (string) $body );
		}
		$body    = \SubtleForms\Support\MergeTags::render( (string) $body, array( 'answers' => $bodyPayload, 'raw' => $payload ) + $mergeContext, $isHtml );

		if ( empty( $to ) || ! is_string( $to ) ) {
			// Nothing to do; record failure but don't throw to avoid breaking other steps.
			$fail   = $context->getMeta( 'action_failures', array() );
			$fail[] = array(
				'action' => 'email',
				'reason' => 'missing_recipient',
			);
			$context->setMeta( 'action_failures', $fail );

			// Debug logging
			$this->log_debug( $context, 'Email failed: Missing recipient', $settings );
			return;
		}

		// Support comma-separated recipients; sanitize and validate each address.
		$raw_recipients = array_map( 'trim', explode( ',', $to ) );
		$valid_recipients = array();
		$invalid_recipients = array();
		foreach ( $raw_recipients as $addr ) {
			$addr = sanitize_email( $addr );
			if ( is_email( $addr ) ) {
				$valid_recipients[] = $addr;
			} else {
				$invalid_recipients[] = $addr;
			}
		}

		if ( empty( $valid_recipients ) ) {
			$fail   = $context->getMeta( 'action_failures', array() );
			$fail[] = array(
				'action' => 'email',
				'reason' => 'invalid_recipient',
				'to'     => $to,
			);
			$context->setMeta( 'action_failures', $fail );

			$this->log_debug( $context, 'Email failed: No valid recipient addresses', array( 'to' => $to ) );
			return;
		}

		if ( ! empty( $invalid_recipients ) ) {
			$this->log_debug( $context, 'Email: Skipping invalid addresses', array( 'invalid' => $invalid_recipients ) );
		}

		$to = implode( ', ', $valid_recipients );

		// Nothing answered at all: say so rather than send a blank email.
		if ( trim( wp_strip_all_tags( $body ) ) === '' ) {
			$body = __( 'A new entry was submitted with no answers.', 'subtleforms' );
		}

		// Ensure headers is array
		if ( ! is_array( $headers ) ) {
			$headers = array();
		}

		// Strip CRLF from each header to prevent header injection attacks.
		$headers = array_map(
			static function ( $header ) {
				return is_string( $header ) ? preg_replace( '/[\r\n]+/', '', $header ) : $header;
			},
			$headers
		);

		// Reply-To may hold a merge tag such as {field:email}; the answer is
		// used only when it is one valid address. From never takes a tag
		// (2.6.0).
		$replyTo = \SubtleForms\Support\ReplyTo::apply(
			$headers,
			is_string( $settings['replyTo'] ?? null ) ? $settings['replyTo'] : '',
			static function ( string $text ) use ( $textPayload, $payload, $mergeContext ): string {
				return \SubtleForms\Support\MergeTags::render( $text, array( 'answers' => $textPayload, 'raw' => $payload ) + $mergeContext, false );
			}
		);
		$headers = $replyTo['headers'];
		if ( $replyTo['dropped'] ) {
			$this->log_debug( $context, 'Email: header left out, it was not one valid address or used a merge tag in From', array( 'headers' => $replyTo['dropped'] ) );
		}

		// Add default headers
		if ( ! $this->has_header( $headers, 'Content-Type' ) ) {
			$headers[] = $isHtml ? 'Content-Type: text/html; charset=UTF-8' : 'Content-Type: text/plain; charset=UTF-8';
		}
		$headers = self::withSender( $headers, $global );

		// Debug logging before send
		$this->log_debug(
			$context,
			'Attempting to send email',
			array(
				'to'      => $to,
				'subject' => $subject,
				'body'    => substr( $body, 0, 200 ) . '...',
			)
		);

		// Dispatch email asynchronously - returns immediately
		$submission_id = $context->getMeta( 'submission_id' );
                $step_id       = $context->getMeta( 'current_step_id', 'email' );
                $dispatched = \SubtleForms\Async\AsyncDispatcher::dispatchEmail( array(
                        'to'            => $to,
                        'subject'       => $subject,
                        'body'          => $body,
                        'headers'       => $headers,
                        'submission_id' => $submission_id,
                        'step_id'       => $step_id,
                        'form_id'       => $context->formId,
                        'audience'      => $this->audience( $settings['to'] ?? '' ),
                        'step_sig'      => \SubtleForms\Async\AsyncDispatcher::stepSignature( $settings ),
                        'submission_locale' => is_string( $context->getMeta( 'submission_locale' ) ) ? $context->getMeta( 'submission_locale' ) : '',
                ) );

                if ( ! $dispatched ) {
                        // Failed to schedule (rare - only if cron system broken)
                        $fail   = $context->getMeta( 'action_failures', array() );
                        $fail[] = array(
                                'action' => 'email',
                                'reason' => 'async_dispatch_failed',
                                'to'     => $to,
                        );
                        $context->setMeta( 'action_failures', $fail );

                        $this->log_debug( $context, 'Email async dispatch failed', array( 'to' => $to ) );
                } else {
                        // Successfully queued (actual send happens async)
                        $this->log_debug( $context, 'Email queued for async delivery', array( 'to' => $to ) );
                }

                // Capture dispatch details for pipeline log enrichment.
                $context->setMeta(
                        'step_output_data',
                        array(
                                'to'               => $to,
                                'subject'          => $subject,
                                'from'             => self::fromValue( $headers, (string) network_home_url() ),
                                'reply_to'         => self::headerValue( $headers, 'Reply-To' ),
                                'format'           => $isHtml ? 'html' : 'text',
                                'body_preview'     => self::previewText( $body, $isHtml ),
                                'recipients_count' => count( $valid_recipients ),
                                'dispatch_method'  => 'async_cron',
                                'dispatched'       => $dispatched,
                        )
                );
        }

	/**
	 * Whether this email is sent as HTML.
	 *
	 * @param array $settings Action settings.
	 * @param mixed $headers  Configured headers.
	 * @return bool
	 */
	private function is_html( array $settings, $headers ): bool {
		if ( isset( $settings['format'] ) && $settings['format'] === 'html' ) {
			return true;
		}
		foreach ( (array) $headers as $header ) {
			if ( is_string( $header ) && preg_match( '#^\s*content-type\s*:\s*text/html#i', $header ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * The answers a recipient setting may draw on: those of Email fields.
	 * Every other answer reads as empty, so a tag that points at a text box
	 * adds no address.
	 *
	 * @param array $answers Answers as text, by field key.
	 * @param array $schema  Form schema.
	 * @return array
	 */
	public static function recipientAnswers( array $answers, array $schema ): array {
		$emailKeys = array();
		foreach ( \SubtleForms\Support\FieldMapper::fields( $schema ) as $entry ) {
			if ( 'email' === $entry['type'] ) {
				$emailKeys[ $entry['key'] ] = true;
			}
		}
		foreach ( $answers as $key => $value ) {
			if ( ! isset( $emailKeys[ $key ] ) ) {
				$answers[ $key ] = '';
			}
		}
		return $answers;
	}

	/**
	 * Turn stored answers into the text that replaces their placeholders.
	 *
	 * Every answer goes through the one answer formatter (2.4.0): option
	 * labels, Yes/No, matrix rows and columns, dates in the field format and
	 * file names with links. Paragraph answers keep their line breaks: as-is
	 * in plain text, as <br> in HTML (2.2.1, bug 4). Rich text keeps its
	 * formatting in HTML and reads as plain text otherwise.
	 *
	 * @param array $payload Answers.
	 * @param array $schema  Form schema.
	 * @param bool  $isHtml  Whether the email is HTML.
	 * @param array $display Display context.
	 * @return array
	 */
	private function format_answers( array $payload, array $schema, bool $isHtml, array $display ): array {
		$fields = array();
		foreach ( \SubtleForms\Support\FieldMapper::fields( $schema ) as $entry ) {
			$fields[ $entry['key'] ] = $entry['field'];
		}
		foreach ( $payload as $key => $value ) {
			$field           = $fields[ $key ] ?? array( 'type' => '' );
			$payload[ $key ] = $isHtml
				? \SubtleForms\Support\EntryValues::toHtml( $value, $field, $display )
				: \SubtleForms\Support\EntryValues::toText( $value, $field, $display );
		}
		return $payload;
	}

	/**
	 * Who an email action writes to, judged from its unreplaced recipient.
	 *
	 * A recipient built from an answer placeholder such as {{email}} goes to the
	 * person who filled in the form; anything else (a fixed address or
	 * {{admin_email}}) is a notification for the site owner. Add-ons use this
	 * to decide what to attach, e.g. an entry PDF only on admin notifications.
	 *
	 * @param mixed $rawTo Recipient setting before placeholders are replaced.
	 * @return string 'admin' or 'submitter'.
	 */
	/**
	 * Whether this audience is allowed by Settings, Email.
	 *
	 * Admin notifications are on unless the switch is off. The confirmation
	 * email is off unless its switch is on.
	 *
	 * @param string $audience admin or submitter.
	 * @param array  $settings subtleforms_settings.
	 * @return bool
	 */
	public static function audienceAllowed( string $audience, array $settings ): bool {
		if ( 'submitter' === $audience ) {
			return ! empty( $settings['user_confirmation_enabled'] );
		}
		if ( array_key_exists( 'admin_notification_enabled', $settings ) ) {
			return ! empty( $settings['admin_notification_enabled'] );
		}
		return true;
	}

	/**
	 * Add a From header from the saved sender when the action has none.
	 *
	 * @param array $headers Email headers.
	 * @param array $settings subtleforms_settings.
	 * @return array
	 */
	public static function withSender( array $headers, array $settings ): array {
		foreach ( $headers as $header ) {
			if ( is_string( $header ) && preg_match( '/^from\s*:/i', $header ) ) {
				return $headers;
			}
		}
		$email = sanitize_email( (string) ( $settings['sender_email'] ?? '' ) );
		if ( '' === $email || ! is_email( $email ) ) {
			return $headers;
		}
		$name = trim( (string) preg_replace( '/[\r\n]+/', '', (string) ( $settings['sender_name'] ?? '' ) ) );
		$headers[] = '' !== $name ? 'From: ' . $name . ' <' . $email . '>' : 'From: ' . $email;
		return $headers;
	}

	/**
	 * Value of the first header with this name, or an empty string.
	 *
	 * @param array  $headers Header lines.
	 * @param string $name    Header name.
	 * @return string
	 */
	public static function headerValue( array $headers, string $name ): string {
		foreach ( $headers as $header ) {
			if ( is_string( $header ) && preg_match( '/^' . preg_quote( $name, '/' ) . '\s*:\s*(.*)$/i', $header, $m ) ) {
				return trim( $m[1] );
			}
		}
		return '';
	}

	/**
	 * The From value for the log: the From header, else the WordPress default.
	 * A mail plugin may still override it when the message is sent.
	 *
	 * @param array  $headers Header lines.
	 * @param string $siteUrl Network home URL.
	 * @return string
	 */
	public static function fromValue( array $headers, string $siteUrl ): string {
		$from = self::headerValue( $headers, 'From' );
		if ( '' !== $from ) {
			return $from;
		}
		$host = (string) wp_parse_url( $siteUrl, PHP_URL_HOST );
		if ( str_starts_with( strtolower( $host ), 'www.' ) ) {
			$host = substr( $host, 4 );
		}
		return 'WordPress <wordpress@' . $host . '>';
	}

	/**
	 * Readable plain text preview of an email body, at most 300 characters.
	 *
	 * @param string $body   Email body.
	 * @param bool   $isHtml Whether the body is HTML.
	 * @return string
	 */
	public static function previewText( string $body, bool $isHtml ): string {
		$text = $isHtml ? \SubtleForms\Support\Mailer::plainText( $body ) : $body;
		$text = preg_replace( '/[ \t]+/', ' ', $text );
		$text = preg_replace( '/ ?\R ?/', "\n", $text );
		$text = trim( preg_replace( '/\n{3,}/', "\n\n", $text ) );
		if ( mb_strlen( $text, 'UTF-8' ) > 300 ) {
			return mb_substr( $text, 0, 300, 'UTF-8' ) . '…';
		}
		return $text;
	}

	private function audience( $rawTo ): string {
		if ( ! is_string( $rawTo ) ) {
			return 'admin';
		}
		$fieldTokens = preg_replace( '/\{\{?\s*(admin_email|site_name|form_title|entry_id|date)\s*\}?\}/', '', $rawTo );
		return preg_match( '/\{\{?\s*(field:)?[a-zA-Z0-9_]+\s*\}?\}/', (string) $fieldTokens ) ? 'submitter' : 'admin';
	}

	/**
	 * Check if headers array contains a specific header type.
	 *
	 * @param array  $headers Headers array.
	 * @param string $type    Header type to check for (e.g., 'Content-Type').
	 * @return bool True if header exists, false otherwise.
	 */
	private function has_header( $headers, $type ) {
		foreach ( $headers as $header ) {
			if ( stripos( $header, $type ) === 0 ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Log debug information if debug mode is enabled.
	 *
	 * @param SubmissionContext $context Submission context.
	 * @param string            $message Log message.
	 * @param array             $data    Additional data to log.
	 */
	private function log_debug( $context, $message, $data = array() ) {
		// Only log if debug mode is enabled
		$settings = get_option( 'subtleforms_settings', array() );
		if ( empty( $settings['debug_mode'] ) ) {
			return;
		}

		$submission_id = $context->getMeta( 'submission_id', 'unknown' );

		Logger::error(
			sprintf(
				'SubtleForms Email Debug [Submission #%s]: %s | Data: %s',
				$submission_id,
				$message,
				wp_json_encode( $data )
			)
		);
	}
}
