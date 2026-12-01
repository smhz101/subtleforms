import { createRoot } from '@wordpress/element';
import { act } from 'react';
import { TokenSelect } from './index';

global.IS_REACT_ACT_ENVIRONMENT = true;

const suggestions = [
	{ value: 'jpg', group: 'Images' },
	{ value: 'png', group: 'Images' },
	{ value: 'pdf', group: 'Documents' },
];

function mount( props ) {
	const onChange = jest.fn();
	const container = document.createElement( 'div' );
	document.body.appendChild( container );
	const root = createRoot( container );
	const render = ( p ) =>
		act( () => root.render( <TokenSelect label="Types" suggestions={ suggestions } onChange={ onChange } { ...props } { ...p } /> ) );
	render();
	return { container, onChange, render };
}

function type( container, text ) {
	const input = container.querySelector( 'input[type="text"]' );
	act( () => {
		input.focus();
	} );
	const setter = Object.getOwnPropertyDescriptor( window.HTMLInputElement.prototype, 'value' ).set;
	act( () => {
		setter.call( input, text );
		input.dispatchEvent( new Event( 'input', { bubbles: true } ) );
	} );
	act( () => {
		input.dispatchEvent( new KeyboardEvent( 'keydown', { key: 'Enter', keyCode: 13, bubbles: true } ) );
	} );
}

afterEach( () => {
	document.body.innerHTML = '';
} );

const validate = ( t ) => ( t === 'exe' ? 'Never .exe' : t === 'zzz' ? 'Unknown .zzz' : '' );

describe( 'TokenSelect', () => {
	it( 'adds a typed token', () => {
		const { container, onChange } = mount( { value: [ 'pdf' ], validate } );
		type( container, 'png' );
		expect( onChange ).toHaveBeenCalledWith( [ 'pdf', 'png' ] );
	} );

	it( 'removes a token', () => {
		const { container, onChange } = mount( { value: [ 'pdf', 'png' ], validate } );
		act( () => {
			container.querySelector( '.components-form-token-field__remove-token' ).click();
		} );
		expect( onChange ).toHaveBeenCalledWith( [ 'png' ] );
	} );

	it( 'refuses a blocked token with its message', () => {
		const { container, onChange } = mount( { value: [], validate } );
		type( container, 'exe' );
		expect( onChange ).not.toHaveBeenCalled();
		expect( container.querySelector( '[role="status"]' ).textContent ).toBe( 'Never .exe' );
	} );

	it( 'refuses an unknown token', () => {
		const { container, onChange } = mount( { value: [], validate } );
		type( container, 'zzz' );
		expect( onChange ).not.toHaveBeenCalled();
		expect( container.querySelector( '[role="status"]' ).textContent ).toBe( 'Unknown .zzz' );
	} );

	it( 'a quick pick adds a group without duplicates', () => {
		const quickPicks = [ { label: 'All images', values: [ 'jpg', 'png' ] } ];
		const { container, onChange } = mount( { value: [ 'jpg', 'pdf' ], validate, quickPicks } );
		act( () => {
			container.querySelector( '.sf-token-select__picks button' ).click();
		} );
		expect( onChange ).toHaveBeenCalledWith( [ 'jpg', 'pdf', 'png' ] );
	} );
} );
