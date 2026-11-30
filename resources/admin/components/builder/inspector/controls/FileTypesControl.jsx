import { memo, useMemo } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import PropertyRow, { useRowIds } from '../PropertyRow';
import { TokenSelect } from '../../../../ui';

/**
 * Turn a saved list ("pdf, .JPG") into clean tokens: no dots, lower case.
 *
 * @param {string|string[]} raw Saved value.
 * @return {string[]} Extensions.
 */
export function parseTypes( raw ) {
	const list = Array.isArray( raw ) ? raw : String( raw ?? '' ).split( ',' );
	return [ ...new Set( list.map( ( e ) => String( e ).trim().replace( /^\.+/, '' ).toLowerCase() ).filter( Boolean ) ) ];
}

/**
 * Allowed file types (File and Image upload): extension tokens with
 * suggestions from what this site allows. Saved as the usual comma list.
 */
const FileTypesControl = memo( function FileTypesControl( { value, onChange, label, help, field } ) {
	const ids = useRowIds();
	const admin = ( typeof window !== 'undefined' && window.subtleformsAdmin ) || {};
	const all = admin.allowedUploadTypes || [];
	const never = admin.blockedUploadTypes || [];
	const tokens = useMemo( () => parseTypes( value ), [ value ] );
	// An image field only takes images.
	const suggestions = useMemo(
		() => ( field?.type === 'image_upload' ? all.filter( ( s ) => s.key === 'images' ) : all ),
		[ all, field?.type ]
	);
	const known = useMemo( () => new Set( suggestions.map( ( s ) => s.value ) ), [ suggestions ] );

	const validate = ( token ) => {
		if ( never.includes( token ) ) {
			/* translators: %s: file extension */
			return sprintf( __( 'SubtleForms never accepts .%s files.', 'subtleforms' ), token );
		}
		if ( ! known.has( token ) ) {
			/* translators: %s: file extension */
			return sprintf( __( 'This site does not allow .%s uploads.', 'subtleforms' ), token );
		}
		return '';
	};

	const of = ( key ) => suggestions.filter( ( s ) => s.key === key ).map( ( s ) => s.value );
	const quickPicks = [
		{ label: __( 'All images', 'subtleforms' ), values: of( 'images' ) },
		...( field?.type === 'image_upload' ? [] : [ { label: __( 'All documents', 'subtleforms' ), values: of( 'documents' ) } ] ),
	];

	return (
		<PropertyRow label={ label } ids={ ids } help={ help } stacked wide>
			<TokenSelect
				id={ ids.id }
				label={ label }
				value={ tokens }
				onChange={ ( next ) => onChange( next.join( ',' ) ) }
				suggestions={ suggestions }
				validate={ validate }
				quickPicks={ quickPicks }
				transform={ ( t ) => t.trim().replace( /^\.+/, '' ).toLowerCase() }
			/>
			{ help ? <p className="sf-prow__note">{ help }</p> : null }
		</PropertyRow>
	);
} );

export default FileTypesControl;
