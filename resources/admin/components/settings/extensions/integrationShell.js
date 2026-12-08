import { createContext, useContext } from '@wordpress/element';

/**
 * What Settings > Integrations gives the screen of one integration: a way to
 * hide the back link and header row it draws, for an add-on screen that shows
 * a second level of its own (Automation > Zapier) with its own back link and
 * header. It is provided around each slot screen and starts visible again
 * whenever another integration is opened.
 */
export const IntegrationShellContext = createContext({ setHeaderHidden: () => {} });

/**
 * Public: add-ons reach it as `window.SubtleFormsExtend.useIntegrationShell`.
 *
 * @return {{setHeaderHidden: Function}} `setHeaderHidden(true)` hides Settings' back link and header row while the add-on draws its own.
 */
export function useIntegrationShell() {
  return useContext(IntegrationShellContext);
}
