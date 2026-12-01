/**
 * 2.13.0: the Max file size and Allowed file types settings of the upload fields.
 */
import { createRoot } from '@wordpress/element';
import { act } from 'react';
import DynamicInspectorPanel from '../DynamicInspectorPanel';
import { ConfigContext } from '../../context/ConfigContext';

global.IS_REACT_ACT_ENVIRONMENT = true;

const definition = {
	inspectorControls: [
		{ type: 'file_size', name: 'maxSize', label: 'Max file size', section: 'validation' },
		{ type: 'file_types', name: 'allowedExtensions', label: 'Allowed file types', help: 'Leave empty to use the default types: pdf, doc, jpg.', section: 'validation' },
	],
};

function mount( field, onUpdate = () => {} ) {
	const container = document.createElement( 'div' );
	document.body.appendChild( container );
	const root = createRoot( container );
	act( () =>
		root.render(
			<ConfigContext.Provider value={ { fieldDefinitions: { file_upload: definition, image_upload: definition } } }>
				<DynamicInspectorPanel field={ { type: 'file_upload', id: 'f', ...field } } onUpdate={ onUpdate } sections={ [ 'validation' ] } />
			</ConfigContext.Provider>
		)
	);
	return container;
}

function setValue( el, text ) {
	const proto = el instanceof window.HTMLSelectElement ? window.HTMLSelectElement : window.HTMLInputElement;
	const setter = Object.getOwnPropertyDescriptor( proto.prototype, 'value' ).set;
	act( () => {
		setter.call( el, text );
		el.dispatchEvent( new Event( el instanceof window.HTMLSelectElement ? 'change' : 'input', { bubbles: true } ) );
	} );
}

const num = ( c ) => c.querySelector( 'input[type="number"]' );
const unit = ( c ) => c.querySelector( 'select' );

beforeEach( () => {
	window.subtleformsAdmin = {
		maxUploadBytes: 67108864,
		allowedUploadTypes: [
			{ value: 'jpg', group: 'Images', key: 'images', image: true },
			{ value: 'bmp', group: 'Images', key: 'images', image: false },
			{ value: 'pdf', group: 'Documents', key: 'documents' },
		],
		blockedUploadTypes: [ 'exe' ],
	};
} );

afterEach( () => {
	document.body.innerHTML = '';
	delete window.subtleformsAdmin;
} );

describe( 'Max file size', () => {
	it( 'shows the largest whole unit', () => {
		let c = mount( { maxSize: 10485760 } );
		expect( num( c ).value ).toBe( '10' );
		expect( unit( c ).value ).toBe( 'MB' );
		document.body.innerHTML = '';
		c = mount( { maxSize: 1536000 } );
		expect( num( c ).value ).toBe( '1500' );
		expect( unit( c ).value ).toBe( 'KB' );
	} );

	it( 'saves a decimal as rounded bytes', () => {
		const onUpdate = jest.fn();
		const c = mount( { maxSize: 10485760 }, onUpdate );
		setValue( num( c ), '2.5' );
		expect( onUpdate ).toHaveBeenLastCalledWith( { maxSize: 2621440 } );
	} );

	it( 'saves an empty value when cleared', () => {
		const onUpdate = jest.fn();
		const c = mount( { maxSize: 10485760 }, onUpdate );
		setValue( num( c ), '' );
		expect( onUpdate ).toHaveBeenLastCalledWith( { maxSize: '' } );
	} );

	it( 'names the server limit and warns above it', () => {
		const c = mount( { maxSize: 10485760 } );
		expect( c.textContent ).toContain( 'Your server accepts files up to 64 MB.' );
		expect( c.textContent ).not.toContain( 'more than your server accepts' );
		setValue( num( c ), '65' );
		expect( c.textContent ).toContain( 'This is more than your server accepts. Larger files will be refused.' );
	} );

	it( 'hides GB below 1 GB and offers it from 1 GB', () => {
		let c = mount( {} );
		expect( [ ...unit( c ).options ].map( ( o ) => o.value ) ).toEqual( [ 'KB', 'MB' ] );
		document.body.innerHTML = '';
		window.subtleformsAdmin.maxUploadBytes = 2147483648;
		c = mount( { maxSize: 1073741824 } );
		expect( [ ...unit( c ).options ].map( ( o ) => o.value ) ).toEqual( [ 'KB', 'MB', 'GB' ] );
		expect( unit( c ).value ).toBe( 'GB' );
	} );
} );

describe( 'Uploads privacy note', () => {
	it( 'shows only when the uploads folder is exposed, with a Site Health link', () => {
		let c = mount( {} );
		expect( c.textContent ).not.toContain( 'not private on this server' );
		document.body.innerHTML = '';
		window.subtleformsAdmin.uploadsExposed = true;
		window.subtleformsAdmin.adminUrls = { siteHealth: 'https://example.test/wp-admin/site-health.php' };
		c = mount( {} );
		expect( c.textContent ).toContain( 'Uploaded files are not private on this server yet. See Site Health for the fix.' );
		expect( c.querySelector( 'a' ).getAttribute( 'href' ) ).toBe( 'https://example.test/wp-admin/site-health.php' );
	} );
} );

describe( 'Allowed file types', () => {
	it( 'loads "pdf, .JPG" as two tokens', () => {
		const c = mount( { allowedExtensions: 'pdf, .JPG' } );
		const tokens = [ ...c.querySelectorAll( '.components-form-token-field__token-text' ) ].map( ( t ) => t.textContent );
		expect( tokens.join( ' ' ) ).toContain( 'pdf' );
		expect( tokens.join( ' ' ) ).toContain( 'jpg' );
		expect( tokens ).toHaveLength( 2 );
	} );

	it( 'the image field is offered only the types it accepts', () => {
		const c = mount( { type: 'image_upload' } );
		const input = c.querySelector( 'input[type="text"]' );
		act( () => input.focus() );
		expect( c.textContent ).toContain( 'jpg' );
		expect( c.textContent ).not.toContain( 'bmp' );
	} );

	it( 'All images adds the image types and saves the comma list', () => {
		const onUpdate = jest.fn();
		const c = mount( { allowedExtensions: 'pdf' }, onUpdate );
		const button = [ ...c.querySelectorAll( 'button' ) ].find( ( b ) => b.textContent === 'All images' );
		act( () => button.click() );
		expect( onUpdate ).toHaveBeenLastCalledWith( { allowedExtensions: 'pdf,jpg,bmp' } );
	} );
} );
