import { __ } from '@wordpress/i18n';
import { Modal } from '../../ui/modals';
import { KeyValueList, CodeBlock } from '../../ui/data';

const LEVELS = () => ({ info: __('Info', 'subtleforms'), warning: __('Warning', 'subtleforms'), error: __('Error', 'subtleforms') });

/** Label for a log level. */
export const levelLabel = (level) => LEVELS()[level] || level;

/** The detail view of one log row, in a modal. `api` rows show the API fields. */
export default function LogDetail({ row, api = false, onClose }) {
  const items = api
    ? [
        { label: __('When', 'subtleforms'), value: row.created_at },
        { label: __('Method', 'subtleforms'), value: row.method },
        { label: __('Route', 'subtleforms'), value: row.route },
        { label: __('Status', 'subtleforms'), value: row.status },
        { label: __('User', 'subtleforms'), value: row.user_id ? `#${row.user_id}` : '' },
        { label: __('Time', 'subtleforms'), value: row.duration_ms !== undefined && row.duration_ms !== null ? `${row.duration_ms} ms` : '' },
      ]
    : [
        { label: __('When', 'subtleforms'), value: row.created_at },
        { label: __('Level', 'subtleforms'), value: levelLabel(row.level) },
        { label: __('Form', 'subtleforms'), value: row.form_title || (row.form_id ? `#${row.form_id}` : '') },
        { label: __('Method', 'subtleforms'), value: row.method },
        { label: __('Address', 'subtleforms'), value: row.url },
        { label: __('HTTP status', 'subtleforms'), value: row.http_status },
        { label: __('Duration', 'subtleforms'), value: row.duration_ms ? `${row.duration_ms} ms` : '' },
      ];
  const full = api ? '' : row.message || '';
  const long = full.length > 70;
  if (long) items.unshift({ label: __('What happened', 'subtleforms'), value: full });
  const title = api ? `${row.method || ''} ${row.route || ''}`.trim() || __('Log entry', 'subtleforms') : long ? `${full.slice(0, 70).trim()}…` : full || __('Log entry', 'subtleforms');
  return (
    <Modal title={title} size='medium' onRequestClose={onClose}>
      <KeyValueList items={items} />
      {row.error ? <CodeBlock label={__('Error', 'subtleforms')} code={String(row.error)} /> : null}
      {row.response ? <CodeBlock label={__('Response', 'subtleforms')} code={String(row.response)} /> : null}
    </Modal>
  );
}
