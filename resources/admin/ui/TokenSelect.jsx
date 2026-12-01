/**
 * TokenSelect: a tag-style multi-select with suggestions, a check on every new
 * token, quick buttons and an error line. Built on FormTokenField and knows
 * nothing about what the tokens are, so any screen can reuse it.
 */
import { useEffect, useRef, useState } from '@wordpress/element';
import { FormTokenField } from '@wordpress/components';

import './TokenSelect.scss';

const MESSAGE_MS = 4000;

/**
 * @param {Object}   props
 * @param {string[]} props.value       Current tokens.
 * @param {Function} props.onChange    Called with the new token list.
 * @param {Array<{value:string,group?:string}>} props.suggestions Offered tokens.
 * @param {Function} props.validate    validate(token) returns '' when fine, else the message to show.
 * @param {Array<{label:string,values:string[]}>} props.quickPicks Buttons that add many tokens at once.
 * @param {Function} props.transform   Optional: cleans a typed token (default trim).
 * @param {string}   props.label       Accessible name of the field.
 * @param {string}   props.id          Id of the input.
 */
export default function TokenSelect( {
	value = [],
	onChange,
	suggestions = [],
	validate = () => '',
	quickPicks = [],
	transform = ( token ) => token.trim(),
	label,
	id,
} ) {
	const [ message, setMessage ] = useState( '' );
	const timer = useRef( null );

	useEffect( () => () => clearTimeout( timer.current ), [] );

	const show = ( text ) => {
		clearTimeout( timer.current );
		setMessage( text );
		if ( text ) {
			timer.current = setTimeout( () => setMessage( '' ), MESSAGE_MS );
		}
	};

	// Every addition goes through here, typed, picked or from a quick button.
	const commit = ( next ) => {
		const accepted = [];
		let error = '';
		next.forEach( ( token ) => {
			if ( value.includes( token ) ) {
				accepted.push( token );
				return;
			}
			const problem = validate( token );
			if ( problem ) {
				error = problem;
			} else if ( ! accepted.includes( token ) ) {
				accepted.push( token );
			}
		} );
		show( error );
		if ( accepted.length !== value.length || accepted.some( ( t, i ) => t !== value[ i ] ) ) {
			onChange( accepted );
		}
	};

	const groups = Object.fromEntries( suggestions.map( ( s ) => [ s.value, s.group ] ) );

	return (
		<div className="sf-token-select">
			{ /* Above the field: the suggestion list opens below it and would push the message out of view. */ }
			{ message ? (
				<p className="sf-prow__note is-error" role="status">
					{ message }
				</p>
			) : null }
			<FormTokenField
				label={ label }
				value={ value }
				suggestions={ suggestions.map( ( s ) => s.value ) }
				onChange={ ( tokens ) => commit( tokens.map( ( t ) => ( typeof t === 'string' ? t : t.value ) ) ) }
				saveTransform={ transform }
				__experimentalExpandOnFocus
				__experimentalShowHowTo={ false }
				__next40pxDefaultSize
				__experimentalRenderItem={ ( { item } ) => (
					<span>{ groups[ item ] ? `${ item } · ${ groups[ item ] }` : item }</span>
				) }
				id={ id }
			/>
			{ quickPicks.length ? (
				<div className="sf-token-select__picks" style={ { display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' } }>
					{ quickPicks.map( ( pick ) => (
						<button
							key={ pick.label }
							type="button"
							className="components-button is-secondary is-small"
							onClick={ () => commit( [ ...value, ...pick.values.filter( ( v ) => ! value.includes( v ) ) ] ) }
						>
							{ pick.label }
						</button>
					) ) }
				</div>
			) : null }
		</div>
	);
}
