import { __ } from '@wordpress/i18n';

/** Filters of the Forms list and their values. The server knows the same names. */
export const FORM_FILTERS = {
	type: [ 'regular', 'multi-step', 'conversational' ],
	entries: [ 'new', 'none' ],
	updated: [ 'today', '7days', '30days', '3months' ],
};

export const NO_FORM_FILTERS = { type: '', entries: '', updated: '' };

export const hasFormFilters = ( filters ) => Object.values( filters || {} ).some( Boolean );

/** Label, width and choices of each filter, for the filter bar. The first choice is "no filter". */
export const formFilterFields = () => [
	{
		id: 'type',
		label: __( 'Type', 'subtleforms' ),
		width: 180,
		options: [
			{ value: '', label: __( 'All types', 'subtleforms' ) },
			{ value: 'regular', label: __( 'Standard', 'subtleforms' ) },
			{ value: 'multi-step', label: __( 'Multi-step', 'subtleforms' ) },
			{ value: 'conversational', label: __( 'Conversational', 'subtleforms' ) },
		],
	},
	{
		id: 'entries',
		label: __( 'Entries', 'subtleforms' ),
		width: 180,
		options: [
			{ value: '', label: __( 'Any number', 'subtleforms' ) },
			{ value: 'new', label: __( 'Has new entries', 'subtleforms' ) },
			{ value: 'none', label: __( 'No entries yet', 'subtleforms' ) },
		],
	},
	{
		id: 'updated',
		label: __( 'Updated', 'subtleforms' ),
		width: 160,
		options: [
			{ value: '', label: __( 'All time', 'subtleforms' ) },
			{ value: 'today', label: __( 'Today', 'subtleforms' ) },
			{ value: '7days', label: __( 'Last 7 days', 'subtleforms' ) },
			{ value: '30days', label: __( 'Last 30 days', 'subtleforms' ) },
			{ value: '3months', label: __( 'Last 3 months', 'subtleforms' ) },
		],
	},
];
