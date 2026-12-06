import { SelectControl, TextControl } from '../../ui/controls';
import { Card, Field, FieldGrid, SwitchRow } from '../../ui/settings';
import { __ } from '@wordpress/i18n';
import FieldError from './FieldError';

const err = ( errors ) => ( errors && errors.length ? errors.join( ' ' ) : undefined );

/**
 * General Settings Tab
 *
 * @param {Object}   props
 * @param {Object}   props.settings     - Current settings values
 * @param {Function} props.updateSetting - (key, value) => void
 * @param {Object}   props.fieldErrors  - Per-field validation errors
 */
export default function GeneralSettings( {
	settings,
	updateSetting,
	fieldErrors = {},
} ) {
	return (
		<>
			<Card title={ __( 'New forms', 'subtleforms' ) }>
				<FieldGrid>
					<Field
						label={ __( 'Default New Form Status', 'subtleforms' ) }
						help={ __(
							'Default status when creating new forms',
							'subtleforms'
						) }
						error={ err( fieldErrors.default_form_status ) }
					>
						<SelectControl
							__nextHasNoMarginBottom
							value={ settings.default_form_status }
							options={ [
								{ label: __( 'Draft', 'subtleforms' ), value: 'draft' },
								{
									label: __( 'Published', 'subtleforms' ),
									value: 'published',
								},
							] }
							onChange={ ( value ) =>
								updateSetting( 'default_form_status', value )
							}
						/>
					</Field>
				</FieldGrid>
			</Card>

			<Card title={ __( 'Autosave', 'subtleforms' ) }>
				<div>
					<SwitchRow
						label={ __( 'Enable Autosave', 'subtleforms' ) }
						help={ __(
							'Automatically save form changes while editing',
							'subtleforms'
						) }
						checked={ settings.autosave_enabled }
						onChange={ ( value ) =>
							updateSetting( 'autosave_enabled', value )
						}
					/>
					<FieldError errors={ fieldErrors.autosave_enabled } />
				</div>
				{ settings.autosave_enabled && (
					<FieldGrid>
						<Field
							label={ __( 'Autosave Interval (seconds)', 'subtleforms' ) }
							help={ __(
								'Time between autosave triggers (1-60 seconds)',
								'subtleforms'
							) }
							error={ err( fieldErrors.autosave_interval ) }
						>
							<TextControl
								__nextHasNoMarginBottom
								type="number"
								value={ String( settings.autosave_interval ) }
								onChange={ ( value ) =>
									updateSetting( 'autosave_interval', value )
								}
								min="1"
								max="60"
							/>
						</Field>
					</FieldGrid>
				) }
			</Card>

			<Card title={ __( 'Deleting', 'subtleforms' ) }>
				<FieldGrid>
					<Field
						label={ __( 'Delete Behavior', 'subtleforms' ) }
						help={ __(
							'How forms and submissions are deleted',
							'subtleforms'
						) }
						error={ err( fieldErrors.delete_behavior ) }
					>
						<SelectControl
							__nextHasNoMarginBottom
							value={ settings.delete_behavior }
							options={ [
								{
									label: __(
										'Soft Delete (Move to Trash)',
										'subtleforms'
									),
									value: 'soft',
								},
								{
									label: __(
										'Hard Delete (Permanent)',
										'subtleforms'
									),
									value: 'hard',
								},
							] }
							onChange={ ( value ) =>
								updateSetting( 'delete_behavior', value )
							}
						/>
					</Field>
				</FieldGrid>
			</Card>

			<Card title={ __( 'Submissions list', 'subtleforms' ) }>
				<FieldGrid>
					<Field
						label={ __( 'Submissions list density', 'subtleforms' ) }
						help={ __(
							'Row padding on the submissions list. An admin who chooses on that page keeps their own choice.',
							'subtleforms'
						) }
						error={ err( fieldErrors.submissions_density ) }
					>
						<SelectControl
							__nextHasNoMarginBottom
							value={ settings.submissions_density || 'default' }
							options={ [
								{ label: __( 'Comfortable', 'subtleforms' ), value: 'comfortable' },
								{ label: __( 'Default', 'subtleforms' ), value: 'default' },
								{ label: __( 'Compact', 'subtleforms' ), value: 'compact' },
							] }
							onChange={ ( value ) => updateSetting( 'submissions_density', value ) }
						/>
					</Field>
					<Field
						label={ __( 'Reading pane', 'subtleforms' ) }
						help={ __(
							'Where an entry opens. Right of the list is the default. No split opens the full entry page.',
							'subtleforms'
						) }
						error={ err( fieldErrors.submissions_reading_pane ) }
					>
						<SelectControl
							__nextHasNoMarginBottom
							value={ settings.submissions_reading_pane || 'right' }
							options={ [
								{ label: __( 'Right of inbox', 'subtleforms' ), value: 'right' },
								{ label: __( 'Below inbox', 'subtleforms' ), value: 'below' },
								{ label: __( 'No split', 'subtleforms' ), value: 'off' },
							] }
							onChange={ ( value ) => updateSetting( 'submissions_reading_pane', value ) }
						/>
					</Field>
				</FieldGrid>
			</Card>
		</>
	);
}
