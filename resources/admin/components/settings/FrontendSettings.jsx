import { TextControl } from '../../ui/controls';
import { Card, Field, FieldGrid, SwitchRow } from '../../ui/settings';
import { __ } from '@wordpress/i18n';
import FieldError from './FieldError';

const err = ( errors ) =>
	errors && errors.length ? errors.join( ' ' ) : undefined;

/**
 * Frontend Settings Tab
 *
 * Controls for success/error messages, redirect URLs, and submission limits.
 *
 * @param {Object}   props
 * @param {Object}   props.settings     - Current settings values
 * @param {Function} props.updateSetting - (key, value) => void
 * @param {Object}   props.fieldErrors  - Per-field validation errors
 */
export default function FrontendSettings( {
	settings,
	updateSetting,
	fieldErrors = {},
} ) {
	return (
		<>
			<Card title={ __( 'Messages', 'subtleforms' ) }>
				<FieldGrid>
					<Field
						label={ __( 'Success Message', 'subtleforms' ) }
						help={ __(
							'Message shown after successful submission',
							'subtleforms'
						) }
						error={ err( fieldErrors.success_message ) }
					>
						<TextControl
							__nextHasNoMarginBottom
							value={ settings.success_message }
							onChange={ ( value ) =>
								updateSetting( 'success_message', value )
							}
						/>
					</Field>
					<Field
						label={ __( 'Error Message', 'subtleforms' ) }
						help={ __(
							'Generic error message shown on submission failure',
							'subtleforms'
						) }
						error={ err( fieldErrors.error_message ) }
					>
						<TextControl
							__nextHasNoMarginBottom
							value={ settings.error_message }
							onChange={ ( value ) =>
								updateSetting( 'error_message', value )
							}
						/>
					</Field>
				</FieldGrid>
			</Card>

			<Card title={ __( 'After submit', 'subtleforms' ) }>
				<FieldGrid>
					<Field
						wide
						label={ __(
							'Redirect After Submit (URL)',
							'subtleforms'
						) }
						help={ __(
							'Optional URL to redirect after submission (leave empty to show message)',
							'subtleforms'
						) }
						error={ err( fieldErrors.redirect_after_submit ) }
					>
						<TextControl
							__nextHasNoMarginBottom
							value={ settings.redirect_after_submit }
							onChange={ ( value ) =>
								updateSetting( 'redirect_after_submit', value )
							}
							placeholder="https://example.com/thank-you"
						/>
					</Field>
				</FieldGrid>
			</Card>

			<Card title={ __( 'Submission limit', 'subtleforms' ) }>
				<div>
					<SwitchRow
						label={ __( 'Enable Submission Limit', 'subtleforms' ) }
						help={ __(
							'Limit submissions per user/IP address',
							'subtleforms'
						) }
						checked={ settings.submission_limit_enabled }
						onChange={ ( value ) =>
							updateSetting( 'submission_limit_enabled', value )
						}
					/>
					<FieldError errors={ fieldErrors.submission_limit_enabled } />
				</div>
				{ settings.submission_limit_enabled && (
					<FieldGrid>
						<Field
							label={ __( 'Maximum Submissions', 'subtleforms' ) }
							help={ __(
								'Maximum number of submissions allowed per user',
								'subtleforms'
							) }
							error={ err( fieldErrors.submission_limit ) }
						>
							<TextControl
								__nextHasNoMarginBottom
								type="number"
								value={ String( settings.submission_limit ) }
								onChange={ ( value ) =>
									updateSetting( 'submission_limit', value )
								}
								min="1"
								max="100"
							/>
						</Field>
					</FieldGrid>
				) }
			</Card>
		</>
	);
}
