import { useState, useEffect, useRef, useCallback } from '@wordpress/element';
import { apiGet } from '../utils/api';
import { takePreloaded } from '../data/preload';
import { formsBatchPath, preloadedFormsBatch } from '../utils/formsBatch';
import { chunkPages } from '../utils/listBatches';
import { keepRowsAfterFailedLoad, listQueryKey } from '../utils/failedLoad';

/**
 * Rows of the Forms list. One request brings several pages (100 rows at most),
 * so most page turns need no request. The first batch can arrive with the page
 * itself (see data/preload.js).
 *
 * @param {Object} view { statusFilter, searchTerm, filters, sortBy, sortDirection, perPage, page }.
 * @return {Object} { rows, total, loading, turning, ready, failed, reload, patch }. See patch below.
 */
export default function useFormsRows( { statusFilter, searchTerm, filters, sortBy, sortDirection, perPage, page } ) {
	const pagesPerBatch = chunkPages( perPage );
	const batchIndex = Math.floor( ( page - 1 ) / pagesPerBatch );
	const chosen = Object.values( filters || {} );
	// The tab, search and filters decide which forms; the rest only orders and cuts them.
	const list = listQueryKey( [ statusFilter, searchTerm, ...chosen ] );
	const query = listQueryKey( [ statusFilter, searchTerm, ...chosen, sortBy, sortDirection, perPage ] );

	// Read once, before the first render, so the list is in the first paint.
	const firstRef = useRef( undefined );
	if ( firstRef.current === undefined ) {
		firstRef.current =
			batchIndex === 0
				? preloadedFormsBatch( takePreloaded, { statusFilter, searchTerm, filters, sortBy, sortDirection, perPage } )
				: null;
	}
	const first = firstRef.current;
	const skipFirstLoad = useRef( !! first );

	const [ loaded, setLoaded ] = useState(
		first ? { list, query, batchIndex: 0, rows: first.rows, total: first.total } : { list: '', query: '', batchIndex: 0, rows: [], total: 0 }
	);
	const [ busy, setBusy ] = useState( ! first );
	const [ failed, setFailed ] = useState( false );
	const generation = useRef( 0 );

	const reload = useCallback( async () => {
		const current = ++generation.current;
		setBusy( true );
		try {
			const { ok, status, body, headers } = await apiGet(
				formsBatchPath( { statusFilter, searchTerm, filters, sortBy, sortDirection, page: batchIndex + 1, perPage: perPage * pagesPerBatch } )
			);
			if ( ! ok ) {
				throw new Error( `API request failed: ${ status }` );
			}
			if ( current !== generation.current ) {
				return;
			}
			const rows = Array.isArray( body?.data ) ? body.data : [];
			const total =
				typeof body?.meta?.total === 'number' ? body.meta.total : parseInt( headers?.get( 'X-WP-Total' ) || '0', 10 );
			setLoaded( { list, query, batchIndex, rows, total, answer: current } );
			setFailed( false );
		} catch ( error ) {
			if ( current !== generation.current ) {
				return;
			}
			console.error( 'Forms list:', error ); // eslint-disable-line no-console
			setFailed( true );
			// Keep rows only for the same tab, search and sort. A failed switch to
			// Trash must not leave the Published forms on screen.
			setLoaded( ( last ) =>
				keepRowsAfterFailedLoad( last.query, query ) && last.batchIndex === batchIndex
					? last
					: { list, query, batchIndex, rows: [], total: 0 }
			);
		} finally {
			if ( current === generation.current ) {
				setBusy( false );
			}
		}
		// `query` holds the filter values; the object itself may be new each time.
	}, [ statusFilter, searchTerm, sortBy, sortDirection, perPage, pagesPerBatch, batchIndex, list, query ] ); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect( () => {
		// The page came with the first batch: nothing to load until the view changes.
		if ( skipFirstLoad.current ) {
			skipFirstLoad.current = false;
			return;
		}
		reload();
	}, [ reload ] );

	// Change the rows on screen before the server answers. Gives back a function
	// that puts the named rows back as they were, for what was not saved. It does
	// nothing once the server has sent the list again.
	const latest = useRef( loaded );
	latest.current = loaded;
	const patch = useCallback( ( change ) => {
		const before = latest.current;
		setLoaded( ( last ) => ( { ...last, rows: change( last.rows ) } ) );
		return ( ids ) =>
			setLoaded( ( last ) => {
				if ( last.answer !== before.answer || last.query !== before.query || last.batchIndex !== before.batchIndex ) {
					return last;
				}
				const now = new Map( last.rows.map( ( row ) => [ row.id, row ] ) );
				return { ...last, rows: before.rows.map( ( row ) => ( ids.includes( row.id ) ? row : now.get( row.id ) ) ).filter( Boolean ) };
			} );
	}, [] );

	const sameView = loaded.query === query;
	const start = ( ( page - 1 ) % pagesPerBatch ) * perPage;
	return {
		rows: loaded.rows.slice( start, start + perPage ),
		total: loaded.total,
		// Other forms, or nothing to show yet: placeholder rows.
		loading: loaded.list !== list || ( busy && loaded.rows.length === 0 ),
		// Another order or page of the same forms: the current rows stay, dimmed.
		turning: loaded.list === list && busy && ( ! sameView || loaded.batchIndex !== batchIndex ),
		// Only once the rows on screen are the ones asked for.
		ready: sameView && loaded.batchIndex === batchIndex && ! busy,
		failed: failed && ! busy,
		reload,
		patch,
	};
}
