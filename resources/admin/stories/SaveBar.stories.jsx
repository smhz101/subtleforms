/**
 * Settings save bar and sticky page header (#278).
 */
import { Notice } from '@wordpress/components';
import { Button } from '../ui/controls';
import '../pages/SettingsPage.scss';

function SaveBar({ saving = false, error = '' }) {
  return (
    <div style={{ minHeight: 160 }}>
      {error && <Notice status='error' isDismissible={false}>{error}</Notice>}
      <div className='sf-savebar' role='region' aria-label='Unsaved changes'>
        <span className='sf-savebar__text'>
          <span className='sf-savebar__dot' aria-hidden='true' />
          You have unsaved changes
        </span>
        <div className='sf-savebar__actions'>
          <Button variant='tertiary' disabled={saving}>Discard</Button>
          <Button variant='primary' isBusy={saving} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default {
  title: 'Settings/SaveBar',
  component: SaveBar,
  tags: ['autodocs'],
};

export const Clean = { render: () => <div style={{ minHeight: 160 }}>No unsaved changes: the bar is not shown.</div> };
export const Dirty = { render: () => <SaveBar /> };
export const Saving = { render: () => <SaveBar saving /> };
export const Error = { render: () => <SaveBar error='Settings could not be saved.' /> };

/** The page header sticks and shrinks to one line after 80px of scrolling. */
export const StickyHeader = {
  render: () => (
    <div className='sf-app__main' style={{ height: 420, overflow: 'auto' }}>
      <div className='sf-page-header' style={{ position: 'sticky', top: 0, background: '#fff' }}>
        <div className='sf-page-header__row'>
          <h1 className='sf-page-header__title'>Settings</h1>
          <Button variant='primary'>Save</Button>
        </div>
        <p className='sf-page-header__description'>Site-wide defaults.</p>
      </div>
      <div style={{ height: 1200, padding: 24 }}>Scroll: the header stays at the top.</div>
    </div>
  ),
};
