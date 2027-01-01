/**
 * Browser history for the submissions list.
 *
 * Opening an entry pushes a history entry. Other admin URL updates replace
 * the current one, so Back returns to the list.
 */

export function historyMode(previous, next) {
	if (!previous) {
		return 'replace';
	}
	const opened = next.submission_id && !previous.submission_id && previous.page === next.page;
	return opened ? 'push' : 'replace';
}

/**
 * Map the current wp-admin URL back to an in-app route. With a split the entry
 * opens in the pane next to the list, without one it opens on its own page.
 *
 * @param {string} href Browser URL.
 * @return {string}
 */
export function adminUrlToRoute(href) {
	const url = new URL(href, 'http://localhost');
	const page = url.searchParams.get('page') || 'subtleforms';
	const formId = url.searchParams.get('form_id');
	const subId = url.searchParams.get('submission_id');
	const tab = url.searchParams.get('tab');
	const search = url.searchParams.get('search');
	const view = url.searchParams.get('view');
	const range = url.searchParams.get('range');
	const params = new URLSearchParams();
	if (formId) params.set('form_id', formId);
	if (tab && tab !== 'all') params.set('tab', tab);
	if (search) params.set('search', search);
	// An older link with unread=1 opens the Unread tab.
	if (url.searchParams.get('unread') === '1') params.set('tab', 'unread');
	if (view) params.set('view', view);
	if (range) params.set('range', range);
	if (page === 'subtleforms-submissions') {
		if (subId && (window.subtleformsAdmin?.submissionsView?.reading_pane ?? 'right') === 'off') {
			return `/submissions/${subId}${params.toString() ? `?${params}` : ''}`;
		}
		if (subId) params.set('submission_id', subId);
		const query = params.toString();
		return query ? `/submissions?${query}` : '/submissions';
	}
	return '';
}

const SUBMISSIONS_PARAMS = ['page', 'form_id', 'submission_id', 'tab', 'search', 'view', 'range', 'unread'];

/**
 * The parameters an add-on tab keeps in the address for itself, such as the
 * record it has open. They stay as long as that tab stays open.
 *
 * @param {URLSearchParams} current Query of the current address.
 * @param {{page: string, params: Object}} next wp-admin page and its parameters.
 * @return {Array<[string, string]>}
 */
export function addonViewParams(current, next) {
	if (!next.params.view || current.get('page') !== next.page || current.get('view') !== next.params.view) {
		return [];
	}
	return [...current.entries()].filter(([key]) => !SUBMISSIONS_PARAMS.includes(key));
}
