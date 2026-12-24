/**
 * Test helper: answer the plugin's REST calls at the lowest layer, the
 * transport of `@wordpress/api-fetch`. The real apiClient, its response
 * unwrapping and the query layer all run; only the network is faked.
 *
 * `routes( method, path, data )` returns the body the server would send (the
 * `{ data: ... }` envelope included), or `{ status, body }` for an error.
 * Every request is kept in `calls` as `{ method, path, data }`.
 */
import apiFetch from '@wordpress/api-fetch';

export function fakeServer( routes ) {
	const calls = [];
	apiFetch.setFetchHandler( async ( options ) => {
		// The v1 middleware turns PUT, PATCH and DELETE into a POST with a header.
		const method = String( options.headers?.[ 'X-HTTP-Method-Override' ] || options.method || 'GET' ).toUpperCase();
		const path = String( options.path ).replace( /[?&]_locale=user/, '' );
		const data = options.data ?? ( options.body ? JSON.parse( options.body ) : undefined );
		calls.push( { method, path, data } );
		let result = routes( method, path, data );
		if ( ! result || result.status === undefined || result.body === undefined ) {
			result = { status: 200, body: result ?? {} };
		}
		const text = JSON.stringify( result.body );
		const response = {
			ok: result.status >= 200 && result.status < 300,
			status: result.status,
			headers: { get: () => null },
			text: async () => text,
			json: async () => JSON.parse( text ),
		};
		if ( ! response.ok ) {
			throw response;
		}
		return response;
	} );
	return calls;
}

/** What `GET /settings` sends: the envelope around `{ success, data }`. */
export const settingsAnswer = ( settings ) => ( { data: { success: true, data: settings } } );
