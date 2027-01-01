import { useState, useEffect } from '@wordpress/element';

/**
 * A value that follows `value` once it has stopped changing. An emptied text
 * field takes effect at once.
 *
 * @param {string} value Value that changes often.
 * @param {number} delay Milliseconds to wait.
 * @return {string} The settled value.
 */
export default function useDebouncedValue( value, delay = 300 ) {
	const [ settled, setSettled ] = useState( value );
	useEffect( () => {
		const timer = setTimeout( () => setSettled( value ), value ? delay : 0 );
		return () => clearTimeout( timer );
	}, [ value, delay ] );
	return value ? settled : '';
}
