import { __ } from '@wordpress/i18n';

/** The initial circle. */
export default function Avatar({ name, title }) {
  return (
    <span className='sf-sub-entry__avatar' aria-hidden='true' title={title}>
      {(name || __('Anonymous', 'subtleforms')).trim().charAt(0).toUpperCase()}
    </span>
  );
}
