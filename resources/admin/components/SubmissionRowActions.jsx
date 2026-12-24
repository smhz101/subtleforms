import { __, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';
import { Icon } from '../ui';
import { RowMenu } from '../ui/navigation';
import IconAction from './IconAction';

/**
 * The star before the sender: one click stars the entry or removes the star.
 *
 * @param {Object}   props
 * @param {Object}   props.submission The entry row.
 * @param {Function} props.onMark     Bulk action on one entry (id, action).
 */
export function SubmissionStar({ submission, onMark }) {
  const isStarred = parseInt(submission.starred, 10) === 1;
  return (
    <IconAction
      label={isStarred ? __('Remove star', 'subtleforms') : __('Star', 'subtleforms')}
      icon={<Icon.Star size={16} />}
      pressed={isStarred}
      className={clsx('sf-submissions-table__star-btn', isStarred && 'is-starred')}
      onClick={(event) => {
        event.stopPropagation();
        onMark(submission.id, isStarred ? 'unstar' : 'star');
      }}
    />
  );
}

/**
 * The "More actions" menu of a submission row: view, flag, trash (restore and
 * delete permanently in the Trash). The star has its own button beside the
 * sender; with that column hidden the menu offers it.
 *
 * @param {Object} props
 * @param {Object} props.submission The entry row.
 * @param {boolean} props.hardDelete Entries are deleted for good, not trashed.
 * @param {Function} props.onView Open the entry (submission).
 * @param {Function} props.onMark Bulk action on one entry (id, action).
 * @param {Function} props.onRestore Restore from the Trash (id).
 * @param {Function} props.onTrash Move to the Trash (id).
 * @param {Function} props.onDelete Ask to delete permanently (id).
 * @param {boolean} [props.showStar] Offer the star in the menu.
 * @param {boolean} [props.deleteBusy] Waiting for delete notices: the menu button is busy.
 */
export default function SubmissionRowActions({ submission, hardDelete, onView, onMark, onRestore, onTrash, onDelete, showStar = false, deleteBusy = false }) {
  const { id, status } = submission;
  const inTrash = status === 'trash';
  const isFlagged = status === 'flagged';
  const isStarred = parseInt(submission.starred, 10) === 1;
  const remove = {
    key: 'delete',
    label: __('Delete permanently', 'subtleforms'),
    icon: <Icon.Trash size={16} />,
    isDestructive: true,
    onClick: () => onDelete(id),
  };

  return (
    <RowMenu
      label={sprintf(
        /* translators: %d: entry number */
        __('More actions for entry #%d', 'subtleforms'),
        id
      )}
      busy={deleteBusy}
      items={[
        { key: 'view', label: __('View', 'subtleforms'), icon: <Icon.Eye size={16} />, onClick: () => onView(submission) },
        showStar && {
          key: 'star',
          label: isStarred ? __('Remove star', 'subtleforms') : __('Star', 'subtleforms'),
          icon: <Icon.Star size={16} />,
          onClick: () => onMark(id, isStarred ? 'unstar' : 'star'),
        },
        {
          key: 'flag',
          label: isFlagged ? __('Remove flag', 'subtleforms') : __('Flag', 'subtleforms'),
          icon: <Icon.AlertCircle size={16} />,
          onClick: () => onMark(id, isFlagged ? 'restore' : 'flagged'),
        },
        status === 'spam' && {
          key: 'not-spam',
          label: __('Not spam', 'subtleforms'),
          icon: <Icon.Undo size={16} />,
          onClick: () => onMark(id, 'restore'),
        },
        inTrash && { key: 'restore', label: __('Restore', 'subtleforms'), icon: <Icon.Undo size={16} />, onClick: () => onRestore(id) },
        inTrash || hardDelete
          ? remove
          : { key: 'trash', label: __('Move to Trash', 'subtleforms'), icon: <Icon.Trash size={16} />, isDestructive: true, onClick: () => onTrash(id) },
      ]}
    />
  );
}
