import Icon from '../../../ui/Icon';
import './screen.scss';

/**
 * The link above an integration screen ("← Integrations"). It is a real link
 * to the address of the screen it returns to, so it can be opened in a new tab;
 * a plain click calls `onBack` instead.
 *
 * @param {Object}   props
 * @param {string}   props.label  Visible text.
 * @param {Function} props.onBack Called on a plain click.
 * @param {string}   props.href   Address of the screen it returns to.
 */
export function BackLink({ label, onBack, href = '#' }) {
  return (
    <a
      className='sf-ext-back'
      href={href}
      onClick={(event) => {
        if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (onBack) onBack();
      }}>
      <Icon.ChevronLeft size={16} aria-hidden='true' />
      {label}
    </a>
  );
}

/**
 * The header row of an integration screen: icon or logo, the title (the size of
 * the tab heading), one line saying what it is for, and on the right whatever
 * `children` holds (the on and off switch).
 *
 * @param {Object} props
 * @param {*}      props.icon        Icon or logo element.
 * @param {boolean} props.bareIcon   Draw the icon without the tinted square (a logo that has its own).
 * @param {string} props.title       Name.
 * @param {string} props.description One line.
 * @param {*}      props.children    Node on the right.
 */
export function ScreenHeader({ icon, bareIcon = false, title, description, children }) {
  return (
    <header className='sf-ext-head'>
      {icon ? (
        <span className={`sf-ext-head__icon${bareIcon ? ' is-bare' : ''}`} aria-hidden='true'>
          {icon}
        </span>
      ) : null}
      <div className='sf-ext-head__text'>
        <h2 className='sf-ext-head__title'>{title}</h2>
        {description ? <p className='sf-ext-head__description'>{description}</p> : null}
      </div>
      {children ? <div className='sf-ext-head__aside'>{children}</div> : null}
    </header>
  );
}
