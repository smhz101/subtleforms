import { logoClass } from './logoState';

/**
 * A service logo, decorative (the name is always written next to it or kept
 * for assistive technology). It is drawn in its own colours; `logoClass`
 * decides whether the style sheet greys it.
 *
 * `logo` is a component receiving { size } (the logos of this plugin), an
 * image address (an add-on's), any element, or nothing: the name is then written in the brand colour.
 *
 * @param {Object}                        props
 * @param {Function|string|import('react').ReactNode} props.logo       Logo component, image address or element.
 * @param {string}                        props.label       Service name (the text fallback).
 * @param {string}                        props.brandColor  Colour of the text fallback.
 * @param {boolean}                       props.enabled     Whether the service is on.
 * @param {number}                        props.size        Height of a square logo in pixels.
 */
export default function ServiceLogo({ logo, label, brandColor, enabled, size = 44 }) {
  const Logo = typeof logo === 'function' ? logo : null;
  let inner;
  if (Logo) {
    inner = <Logo size={size} />;
  } else if (typeof logo === 'string' && logo) {
    inner = <img src={logo} alt='' width={size} height={size} style={{ objectFit: 'contain' }} />;
  } else if (logo) {
    inner = logo;
  } else {
    inner = (
      <span className='sf-svc-logo__wordmark' style={brandColor ? { color: brandColor } : undefined}>
        {label}
      </span>
    );
  }
  return (
    <span className={`sf-svc-logo ${logoClass(enabled)}`} aria-hidden='true'>
      {inner}
    </span>
  );
}

/**
 * The mark of a service in a square: its logo when it has one, otherwise the
 * first letter on the brand colour. Decorative; the name is written beside it.
 *
 * @param {Object}  props
 * @param {*}       props.logo       Logo component, image address or element.
 * @param {string}  props.label      Service name.
 * @param {string}  props.brandColor Colour of the letter square.
 * @param {boolean} props.enabled    Whether the service is on (a logo is grey while off).
 * @param {number}  props.size       Side in pixels.
 */
export function ServiceMark({ logo, label, brandColor, enabled, size = 40 }) {
  if (logo && !logo.wide) {
    return <ServiceLogo logo={logo} label={label} brandColor={brandColor} enabled={enabled} size={size - 8} />;
  }
  return (
    <span className='sf-svc-letter' aria-hidden='true' style={{ background: brandColor || 'var(--sf-text-muted)', width: size, height: size }}>
      {String(label || '?').charAt(0).toUpperCase()}
    </span>
  );
}
