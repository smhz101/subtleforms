import { Button } from '../../ui/controls';
import { __, sprintf } from '@wordpress/i18n';

/** Previous and Next under a log table. Hidden when there is one page or none. */
export default function Pager({ page, pages, setPage }) {
  if (pages <= 1) return null;
  return (
    <nav className='sf-logs__pager' aria-label={__('Pagination', 'subtleforms')}>
      <span className='sf-logs__page'>
        {sprintf(
          /* translators: 1: current page, 2: page count */
          __('Page %1$d of %2$d', 'subtleforms'),
          page,
          pages
        )}
      </span>
      <div className='sf-logs__pager-buttons'>
        <Button variant='secondary' disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>
          {__('Previous', 'subtleforms')}
        </Button>
        <Button variant='secondary' disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>
          {__('Next', 'subtleforms')}
        </Button>
      </div>
    </nav>
  );
}
