/**
 * Notices Stories
 *
 * useNotices() sends these to the WordPress notices store: success is a
 * snackbar that goes away by itself, error, warning and info are inline and
 * dismissible. The stories show how each kind looks.
 */
import { Notice } from '@wordpress/components';

export default {
  title: 'Components/Notices',
  tags: ['autodocs'],
};

const Inline = ({ status, children }) => (
  <Notice status={status} isDismissible>
    {children}
  </Notice>
);

export const Inline_Notices = {
  name: 'Inline (error, warning, info)',
  render: () => (
    <div style={{ display: 'grid', gap: 8 }}>
      <Inline status='error'>Could not save the form. This stays until dismissed.</Inline>
      <Inline status='warning'>Nothing to export for these filters.</Inline>
      <Inline status='info'>Entries are kept for 90 days.</Inline>
    </div>
  ),
};

export const Snackbar_Success = {
  name: 'Snackbar (success)',
  render: () => (
    <div className='components-snackbar-list'>
      <div className='components-snackbar is-success'>
        <div className='components-snackbar__content'>Form duplicated</div>
      </div>
    </div>
  ),
};
