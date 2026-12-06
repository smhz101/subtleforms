import clsx from 'clsx';

/**
 * A settings card: header row with a title, an optional description and actions,
 * then the body. Direct children rows are separated by a hairline.
 */
export default function Card({ title, description, actions, className, children, titleId, ...rest }) {
  return (
    <section className={clsx('sf-card', className)} aria-labelledby={title ? titleId : undefined} {...rest}>
      {(title || actions) && (
        <header className='sf-card__header'>
          <div className='sf-card__heading'>
            {title && (
              <h3 className='sf-card__title' id={titleId}>
                {title}
              </h3>
            )}
            {description && <p className='sf-card__description'>{description}</p>}
          </div>
          {actions && <div className='sf-card__actions'>{actions}</div>}
        </header>
      )}
      <div className='sf-card__body'>{children}</div>
    </section>
  );
}
