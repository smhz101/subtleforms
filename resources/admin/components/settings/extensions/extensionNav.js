/**
 * Which integration of Settings > Integrations is open lives in the address
 * (`#tab=extensions&ext=webhooks`). These helpers read and change it, so the
 * hub tiles, the back links and the browser's Back and Forward buttons agree.
 */
export const EXT_EVENT = 'subtleforms:ext-nav';

/** @return {string} The open integration's slug, or '' for the hub. */
export function currentExtension() {
  try {
    return new URLSearchParams(window.location.hash.replace(/^#/, '')).get('ext') || '';
  } catch (e) {
    return '';
  }
}

/**
 * Address of an integration's screen (or the hub for ''). A screen inside the
 * old integration (`service`) is dropped.
 *
 * @param {string} slug Integration slug, or '' for the hub.
 * @return {string} Hash address.
 */
export function hrefForExtension(slug) {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  params.delete('service');
  if (slug) params.set('ext', slug);
  else params.delete('ext');
  return `#${params.toString()}`;
}

/**
 * Open an integration's screen (or the hub for ''). A new history entry is
 * added, so the browser's Back button returns to where the person was.
 *
 * @param {string} slug Integration slug, or '' for the hub.
 */
export function goToExtension(slug) {
  window.history.pushState(null, '', hrefForExtension(slug));
  window.dispatchEvent(new CustomEvent(EXT_EVENT));
}
