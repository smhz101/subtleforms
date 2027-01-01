import Avatar from '../Avatar';
import './entry.scss';

/**
 * Who sent an entry: avatar, name, email and phone links, a meta line, and
 * the action buttons (`children`).
 *
 * @param {Object} props
 * @param {string} props.title        The heading, usually the sender's name.
 * @param {string} [props.avatarName] Name the avatar letter comes from.
 * @param {string} [props.email]      Email address, drawn as a mailto link.
 * @param {string} [props.phone]      Phone number, drawn as a tel link.
 * @param {*}      [props.meta]       The grey line: form, entry number, time.
 * @param {string} [props.actionsLabel] Accessible name of the action group.
 */
export default function EntryHeader({ title, avatarName, email, phone, meta, actionsLabel, children }) {
  return (
    <header className='sf-entry-header'>
      <div className='sf-entry-header__who'>
        <Avatar name={avatarName} />
        <div className='sf-entry-header__text'>
          <h1>{title}</h1>
          {(email || phone) && (
            <p className='sf-entry-header__contact'>
              {email && <a href={`mailto:${encodeURIComponent(email).replace('%40', '@')}`}>{email}</a>}
              {email && phone ? <span aria-hidden='true'> · </span> : null}
              {phone && <a href={`tel:${phone.replace(/[^\d+*#]/g, '')}`}>{phone}</a>}
            </p>
          )}
          {meta && <p className='sf-entry-header__meta'>{meta}</p>}
        </div>
      </div>
      {children && (
        <div className='sf-entry-header__actions' role='group' aria-label={actionsLabel}>
          {children}
        </div>
      )}
    </header>
  );
}
