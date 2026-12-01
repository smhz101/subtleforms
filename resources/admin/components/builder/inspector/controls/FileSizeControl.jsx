import { memo, useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import PropertyRow, { useRowIds } from '../PropertyRow';

const UNITS = { KB: 1024, MB: 1048576, GB: 1073741824 };

/**
 * The largest unit in which the bytes are a whole number.
 *
 * @param {number}   bytes Stored size.
 * @param {string[]} names Units on offer, smallest first.
 * @return {{text: string, unit: string}} What the control shows.
 */
export function split( bytes, names ) {
	const n = Number( bytes );
	if ( ! n || n <= 0 ) {
		return { text: '', unit: 'MB' };
	}
	const whole = [ ...names ].reverse().find( ( u ) => n % UNITS[ u ] === 0 );
	const unit = whole || 'KB';
	return { text: String( Math.round( ( n / UNITS[ unit ] ) * 100 ) / 100 ), unit };
}

/** A size for the help line, such as 64 MB. */
export function format( bytes ) {
	const unit = bytes >= UNITS.GB ? 'GB' : bytes >= UNITS.MB ? 'MB' : 'KB';
	return `${ Math.round( ( bytes / UNITS[ unit ] ) * 100 ) / 100 } ${ unit }`;
}

/**
 * Max file size (File and Image upload): a number and a unit. Saved in bytes;
 * empty means the server limit.
 */
const FileSizeControl = memo( function FileSizeControl( { value, onChange, label, disabled } ) {
	const ids = useRowIds();
	const server = Number( ( typeof window !== 'undefined' && window.subtleformsAdmin?.maxUploadBytes ) || 0 );
	const names = server >= UNITS.GB ? [ 'KB', 'MB', 'GB' ] : [ 'KB', 'MB' ];
	const [ state, setState ] = useState( () => split( value, names ) );
	const sent = useRef( value );

	// A change from outside (another field selected, undo) replaces what is shown.
	useEffect( () => {
		if ( value !== sent.current ) {
			sent.current = value;
			setState( split( value, names ) );
		}
	}, [ value ] ); // eslint-disable-line react-hooks/exhaustive-deps

	const emit = ( text, unit ) => {
		setState( { text, unit } );
		const number = parseFloat( text );
		const bytes = text === '' || Number.isNaN( number ) || number <= 0 ? '' : Math.round( number * UNITS[ unit ] );
		sent.current = bytes;
		onChange( bytes );
	};

	const bytes = Math.round( ( parseFloat( state.text ) || 0 ) * UNITS[ state.unit ] );
	const over = server > 0 && bytes > server;

	const admin = ( typeof window !== 'undefined' && window.subtleformsAdmin ) || {};

	return (
		<>
			{ admin.uploadsExposed ? (
				<p className="sf-prow__note is-error" role="status">
					{ __( 'Uploaded files are not private on this server yet.', 'subtleforms' ) }{ ' ' }
					<a href={ admin.adminUrls?.siteHealth || 'site-health.php' }>{ __( 'See Site Health for the fix.', 'subtleforms' ) }</a>
				</p>
			) : null }
			<PropertyRow label={ label } ids={ ids } stacked wide>
				<span className="sf-prow__number">
					<input
						type="number"
						id={ ids.id }
						className="sf-prow__input sf-prow__input--number"
						value={ state.text }
						min="0"
						step="any"
						placeholder={ __( 'Server limit', 'subtleforms' ) }
						disabled={ disabled }
						aria-describedby={ ids.helpId }
						onChange={ ( event ) => emit( event.target.value, state.unit ) }
					/>
					<select
						className="sf-prow__input"
						style={ { width: 'auto' } }
						aria-label={ __( 'Unit', 'subtleforms' ) }
						value={ state.unit }
						disabled={ disabled }
						onChange={ ( event ) => emit( state.text, event.target.value ) }
					>
						{ names.map( ( u ) => (
							<option key={ u } value={ u }>
								{ u }
							</option>
						) ) }
					</select>
				</span>
				{ server > 0 ? (
					<p className="sf-prow__note" id={ ids.helpId }>
						{ /* translators: %s: size such as 64 MB */ }
						{ sprintf( __( 'Your server accepts files up to %s.', 'subtleforms' ), format( server ) ) }
					</p>
				) : null }
				{ over ? (
					<p className="sf-prow__note is-error" role="status">
						{ __( 'This is more than your server accepts. Larger files will be refused.', 'subtleforms' ) }
					</p>
				) : null }
			</PropertyRow>
		</>
	);
} );

export default FileSizeControl;
