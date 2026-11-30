#!/usr/bin/env node
/**
 * Writes build/frontend/strings.json (2.12.1): the msgids the front-end code
 * uses, with plural and context, read from resources/frontend.
 *
 * The plugin uses it to pick only these strings out of the site's
 * "subtleforms" translations when WordPress has no JSON file for the script
 * (see FrontendAssets::translationFallback). Calls of __(), _x(), _n() and
 * _nx() with the "subtleforms" text domain are found.
 */
const fs = require( 'fs' );
const path = require( 'path' );

const root = path.join( __dirname, '..' );
const S = '(?:\'(?:[^\'\\\\]|\\\\.)*\'|"(?:[^"\\\\]|\\\\.)*")';
const N = '[^,()\'"`]+';
const D = '[\'"]subtleforms[\'"]';
const calls = [
	{ re: new RegExp( `\\b__\\(\\s*(${ S })\\s*,\\s*${ D }\\s*\\)`, 'g' ), keys: [ 'msgid' ] },
	{ re: new RegExp( `\\b_x\\(\\s*(${ S })\\s*,\\s*(${ S })\\s*,\\s*${ D }\\s*\\)`, 'g' ), keys: [ 'msgid', 'context' ] },
	{ re: new RegExp( `\\b_n\\(\\s*(${ S })\\s*,\\s*(${ S })\\s*,\\s*${ N }\\s*,\\s*${ D }\\s*\\)`, 'g' ), keys: [ 'msgid', 'plural' ] },
	{ re: new RegExp( `\\b_nx\\(\\s*(${ S })\\s*,\\s*(${ S })\\s*,\\s*${ N }\\s*,\\s*(${ S })\\s*,\\s*${ D }\\s*\\)`, 'g' ), keys: [ 'msgid', 'plural', 'context' ] },
];

const unquote = ( literal ) =>
	literal
		.slice( 1, -1 )
		.replace( /\\(u[0-9a-fA-F]{4}|.)/g, ( m, c ) => ( { n: '\n', t: '\t', r: '\r' }[ c ] ?? ( c[ 0 ] === 'u' && c.length === 5 ? String.fromCharCode( parseInt( c.slice( 1 ), 16 ) ) : c ) ) );

const walk = ( dir ) =>
	fs.readdirSync( dir, { withFileTypes: true } ).flatMap( ( e ) => {
		const p = path.join( dir, e.name );
		if ( e.isDirectory() ) {
			return walk( p );
		}
		return /\.(jsx?|tsx?)$/.test( e.name ) && ! /\.(test|stories)\./.test( e.name ) ? [ p ] : [];
	} );

const found = new Map();
for ( const file of walk( path.join( root, 'resources', 'frontend' ) ) ) {
	const src = fs.readFileSync( file, 'utf8' );
	for ( const { re, keys } of calls ) {
		for ( const m of src.matchAll( re ) ) {
			const entry = {};
			keys.forEach( ( k, i ) => ( entry[ k ] = unquote( m[ i + 1 ] ) ) );
			found.set( JSON.stringify( entry ), entry );
		}
	}
}

const out = path.join( root, 'build', 'frontend', 'strings.json' );
fs.mkdirSync( path.dirname( out ), { recursive: true } );
fs.writeFileSync( out, JSON.stringify( [ ...found.values() ] ) );
console.log( `strings.json: ${ found.size } strings` );
