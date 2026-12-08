import { __ } from '@wordpress/i18n';
import { Skeleton, SkeletonText } from '../../../ui/loading';

/**
 * What a card looks like while its data is still coming: the card shell, a
 * title bar and lines of text. It stands in for a full-panel spinner. When the
 * real title is known, pass it and only the body is a skeleton.
 *
 * Public: add-ons reach it as `window.SubtleFormsExtend.PanelSkeleton`.
 *
 * @param {Object} props
 * @param {string} props.title Card title, when known.
 * @param {number} props.lines Lines of text in the body.
 */
export default function PanelSkeleton({ title, lines = 3 }) {
  return (
    <section className='sf-card sf-panel-skeleton' role='status' aria-busy='true'>
      <header className='sf-card__header'>
        <div className='sf-card__heading'>
          {title ? <h3 className='sf-card__title'>{title}</h3> : <Skeleton width='180px' height='20px' />}
        </div>
      </header>
      <div className='sf-card__body'>
        <span className='screen-reader-text'>{__('Loading…', 'subtleforms')}</span>
        <SkeletonText lines={lines} />
      </div>
    </section>
  );
}
