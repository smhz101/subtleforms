import { useState } from '@wordpress/element';
import { SelectControl } from '../../ui/controls';
import { __ } from '@wordpress/i18n';
import { useLogList } from '../../data/queries/tools';
import { formOptionLabel } from '../../utils/toolLabels';
import { DataTable, StatusBadge } from '../../ui/data';
import { Card } from '../../ui/settings';
import { EmptyState } from '../../ui/loading';
import Pager from './Pager';
import LogDetail, { levelLabel } from './LogDetail';

const TONES = { error: 'danger', warning: 'warning', info: 'info' };

/**
 * Activity and Webhooks: the same table, a different `kind`.
 *
 * @param {Object} props
 * @param {string} props.kind  'activity' or 'webhook'.
 * @param {Array}  props.forms Forms for the Form filter.
 * @param {string} props.title Card title.
 * @param {string} props.description Card description.
 */
export default function LogList({ kind, forms, title, description }) {
  const [page, setPage] = useState(1);
  const [level, setLevel] = useState('');
  const [formId, setFormId] = useState('');
  const [open, setOpen] = useState(null);
  const { data, isPending } = useLogList({ kind, page, level, formId });

  const rows = data?.rows || [];
  const pages = Math.max(1, Math.ceil((data?.total || 0) / 20));

  const columns = [
    { key: 'created_at', label: __('When', 'subtleforms'), width: '176px', render: (row) => <span className='sf-logs__when'>{row.created_at}</span> },
    {
      key: 'level',
      label: __('Level', 'subtleforms'),
      width: '120px',
      render: (row) => (
        <StatusBadge narrow tone={TONES[row.level] || 'info'}>
          {levelLabel(row.level)}
        </StatusBadge>
      ),
    },
    { key: 'form', label: __('Form', 'subtleforms'), width: '160px', render: (row) => <span className='sf-logs__form'>{row.form_title || (row.form_id ? `#${row.form_id}` : '-')}</span> },
    {
      key: 'message',
      label: __('What happened', 'subtleforms'),
      render: (row) => (
        <>
          {row.message}
          {row.url && (
            <div className='sf-logs__meta'>
              {row.method} {row.url}
              {row.http_status ? ` · ${row.http_status}` : ''}
            </div>
          )}
        </>
      ),
    },
  ];

  const filters = (
    <div className='sf-logs__filters'>
      <SelectControl
        label={__('Level', 'subtleforms')}
        value={level}
        options={[
          { label: __('Any level', 'subtleforms'), value: '' },
          { label: __('Info', 'subtleforms'), value: 'info' },
          { label: __('Warning', 'subtleforms'), value: 'warning' },
          { label: __('Error', 'subtleforms'), value: 'error' },
        ]}
        onChange={(value) => {
          setPage(1);
          setLevel(value);
        }}
        __nextHasNoMarginBottom
      />
      <SelectControl
        label={__('Form', 'subtleforms')}
        value={formId}
        options={[
          { label: __('Any form', 'subtleforms'), value: '' },
          ...forms.map((form) => ({ label: formOptionLabel(form), value: String(form.id) })),
        ]}
        onChange={(value) => {
          setPage(1);
          setFormId(value);
        }}
        __nextHasNoMarginBottom
      />
    </div>
  );

  return (
    <Card className='sf-logs-card' title={title} description={description} actions={filters}>
      <DataTable
        caption={title}
        columns={columns}
        rows={rows}
        loading={isPending}
        empty={<EmptyState title={__('Nothing here yet.', 'subtleforms')} description={__('Entries appear here as soon as something happens.', 'subtleforms')} />}
        onRowClick={setOpen}
      />
      <Pager page={page} pages={pages} setPage={setPage} />
      {open && <LogDetail row={open} onClose={() => setOpen(null)} />}
    </Card>
  );
}
