import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { useApiLog } from '../../data/queries/tools';
import { DataTable } from '../../ui/data';
import { Card } from '../../ui/settings';
import { EmptyState } from '../../ui/loading';
import Pager from './Pager';
import LogDetail from './LogDetail';

/** The API log: REST calls to SubtleForms from the last 30 days. */
export default function ApiLog({ title, description }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const { data, isPending } = useApiLog(page);

  const rows = data?.rows || [];
  const pages = Math.max(1, Math.ceil((data?.total || 0) / 20));

  const columns = [
    { key: 'created_at', label: __('When', 'subtleforms'), render: (row) => <span className='sf-logs__when'>{row.created_at}</span> },
    { key: 'method', label: __('Method', 'subtleforms') },
    { key: 'route', label: __('Route', 'subtleforms') },
    { key: 'status', label: __('Status', 'subtleforms') },
    { key: 'user_id', label: __('User', 'subtleforms'), render: (row) => (row.user_id ? `#${row.user_id}` : '-') },
    { key: 'duration_ms', label: __('Time', 'subtleforms'), render: (row) => `${row.duration_ms} ms` },
  ];

  return (
    <Card className='sf-logs-card' title={title} description={description}>
      <DataTable
        caption={title}
        columns={columns}
        rows={rows}
        loading={isPending}
        empty={<EmptyState title={__('Nothing here yet.', 'subtleforms')} description={__('Entries appear here as soon as something happens.', 'subtleforms')} />}
        onRowClick={setOpen}
      />
      <Pager page={page} pages={pages} setPage={setPage} />
      {open && <LogDetail row={open} api onClose={() => setOpen(null)} />}
    </Card>
  );
}
