import clsx from 'clsx';

const ROLES = { info: 'status', success: 'status', error: 'alert' };

/**
 * A static message inside a settings card. Never dismissible, never timed.
 * `error` is an alert, `info` and `success` are status, `warning` has no live
 * role because it renders with the page.
 */
export default function InlineNotice({ status = 'info', title, children, actions, className }) {
  const role = ROLES[status];
  return (
    <div className={clsx('sf-inline-notice', `sf-inline-notice--${status}`, className)} role={role}>
      {title && <p className='sf-inline-notice__title'>{title}</p>}
      <div className='sf-inline-notice__body'>{children}</div>
      {actions && <div className='sf-inline-notice__actions'>{actions}</div>}
    </div>
  );
}
