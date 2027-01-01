/**
 * Keep a list's tab, search, filters and page in the address (`#tab=draft&s=quote&paged=2`),
 * so a reload, a bookmark or the browser's Back button returns to the same view.
 * Values that are the default are left out. Other parameters are kept.
 */

const params = () => new URLSearchParams( window.location.hash.replace( /^#/, '' ) );

/**
 * @param {string[]} tabs      Known tabs, the default one first.
 * @param {Object}   [filters] Known values of each filter, by name.
 * @return {{tab: string, search: string, filters: Object, page: number}} The view in the address.
 */
export function readListAddress( tabs, filters = {} ) {
	const values = params();
	const tab = values.get( 'tab' );
	const page = parseInt( values.get( 'paged' ), 10 );
	return {
		tab: tabs.includes( tab ) ? tab : tabs[ 0 ],
		search: values.get( 's' ) || '',
		filters: Object.fromEntries(
			Object.entries( filters ).map( ( [ name, known ] ) => [ name, known.includes( values.get( name ) ) ? values.get( name ) : '' ] )
		),
		page: page > 0 ? page : 1,
	};
}

/**
 * @param {{tab: string, search: string, filters: ?Object, page: number}} view       View to write.
 * @param {string}                                      defaultTab Tab that is left out.
 */
export function writeListAddress( { tab, search, filters = {}, page }, defaultTab ) {
	const values = params();
	const put = ( name, value, isDefault ) => ( isDefault ? values.delete( name ) : values.set( name, value ) );
	put( 'tab', tab, tab === defaultTab );
	put( 's', search, ! search );
	Object.entries( filters ).forEach( ( [ name, value ] ) => put( name, value, ! value ) );
	put( 'paged', String( page ), page <= 1 );
	const hash = values.toString();
	const next = hash ? `#${ hash }` : window.location.pathname + window.location.search;
	if ( hash === window.location.hash.replace( /^#/, '' ) ) {
		return;
	}
	// The router's own state stays as it is.
	window.history.replaceState( window.history.state, '', next );
}
