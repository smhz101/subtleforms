import { __ } from '@wordpress/i18n';
import Card from './Card';

/**
 * A card with a red border. It only lays out: put danger outline Buttons inside
 * (`<Button variant='secondary' isDestructive>`) and ask first with `useConfirm`.
 */
export default function DangerZone({ children, title = __('Danger zone', 'subtleforms') }) {
  return (
    <Card title={title} className='sf-card--danger'>
      {children}
    </Card>
  );
}
