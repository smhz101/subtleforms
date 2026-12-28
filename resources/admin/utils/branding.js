/**
 * How the admin app names the plugin (2.1): name, menu name and logo.
 *
 * `markSvg` is sanitised server side (svg, g and path only).
 * Comes from `subtleformsAdmin.branding`, built by AdminMenu::branding() and
 * filtered by `subtleforms/admin_branding`.
 */
/** The plugin's own name. The logo compares with it to tell a custom brand. */
export const DEFAULT_NAME = 'Subtle Forms';

const DEFAULTS = {
  name: DEFAULT_NAME,
  menuName: DEFAULT_NAME,
  logoUrl: '',
  markSvg: '',
};

const SUPPORT_URL = 'https://subtleforms.com/support';

/** Where "Get support" links go. */
export function supportUrl() {
  return SUPPORT_URL;
}

export function getBranding() {
  const b = window.subtleformsAdmin?.branding;
  const out = { ...DEFAULTS };
  if (b && typeof b === 'object') {
    ['name', 'menuName', 'logoUrl', 'markSvg'].forEach((key) => {
      if (typeof b[key] === 'string') out[key] = b[key];
    });
  }
  return out;
}
