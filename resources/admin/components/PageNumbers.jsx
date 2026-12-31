import { __, sprintf } from '@wordpress/i18n';
import { Button } from '../ui/controls';
import Icon from '../ui/Icon';
import './PageNumbers.scss';

/**
 * The page numbers to show: at most `max`, always with the first and the last
 * page. A gap is `null`.
 *
 * @param {number} page  Current page.
 * @param {number} total Number of pages.
 * @param {number} max   5, or 3 where there is little room.
 * @return {Array<number|null>} For example [1, null, 5, 6, 7, null, 12].
 */
export function pageItems(page, total, max = 5) {
  if (total <= max) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const around = max >= 5 ? 1 : 0;
  // Near an end, the numbers run on from that end.
  const run = max - 1;
  if (page <= run - around) {
    return [...Array.from({ length: run }, (_, i) => i + 1), null, total];
  }
  if (page > total - run + around) {
    return [1, null, ...Array.from({ length: run }, (_, i) => total - run + 1 + i)];
  }
  const middle = [];
  for (let n = page - around; n <= page + around; n++) {
    middle.push(n);
  }
  return [1, null, ...middle, null, total];
}

/**
 * Page numbers with an arrow on each side. Shows nothing when there is only
 * one page.
 *
 * @param {Object}   props
 * @param {number}   props.page     Current page.
 * @param {number}   props.total    Number of pages.
 * @param {Function} props.onChange Called with the page to open.
 * @param {number}   props.max      Most numbers to show: 5, or 3 for a narrow place.
 */
export default function PageNumbers({ page = 1, total = 1, onChange = () => {}, max = 5 }) {
  if (total <= 1) {
    return null;
  }
  const arrow = (label, icon, target, disabled) => (
    <Button
      variant='tertiary'
      size='compact'
      className='sf-page-numbers__arrow'
      icon={icon}
      label={label}
      disabled={disabled}
      accessibleWhenDisabled
      onClick={() => onChange(target)}
    />
  );
  return (
    <nav className='sf-page-numbers' aria-label={__('Pages', 'subtleforms')}>
      {arrow(__('Previous page', 'subtleforms'), <Icon.ChevronLeft size={16} />, page - 1, page <= 1)}
      {pageItems(page, total, max).map((number, index) =>
        number === null ? (
          <span key={`gap-${index}`} className='sf-page-numbers__gap' aria-hidden='true'>
            …
          </span>
        ) : (
            <Button
              key={number}
              variant={number === page ? 'primary' : 'tertiary'}
              size='compact'
              className='sf-page-numbers__page'
              aria-current={number === page ? 'page' : undefined}
              aria-label={sprintf(
                /* translators: %s: page number */
                __('Page %s', 'subtleforms'),
                number.toLocaleString()
              )}
              onClick={() => number !== page && onChange(number)}>
              {number.toLocaleString()}
            </Button>
        )
      )}
      {arrow(__('Next page', 'subtleforms'), <Icon.ChevronRight size={16} />, page + 1, page >= total)}
    </nav>
  );
}
