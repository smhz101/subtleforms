/* eslint-disable react/jsx-key -- the elements sit in [name, node] pairs; states() keys them. */
/**
 * One section per export of window.SubtleFormsExtend.ui, keyed by the export name.
 * gallery.test.jsx fails when an export has no section here. Dev only: strings
 * are not translated.
 */
import { useState, useRef, useEffect } from '@wordpress/element';
import { Notice, SnackbarList } from '@wordpress/components';
import * as kit from '../index';
import Icon from '../../Icon';

const LONG = 'Benachrichtigungseinstellungen fur neue Formulareintrage';
const NOOP = () => {};
const LIST_BULK = [
  { key: 'read', label: 'Mark read', icon: <Icon.MailOpen size={16} />, onClick: NOOP },
  { key: 'export', label: 'Export selected (CSV)', icon: <Icon.Download size={16} />, onClick: NOOP },
  { key: 'star', label: 'Remove star', inMenu: true, onClick: NOOP },
  { key: 'trash', label: 'Move to Trash', icon: <Icon.Trash size={16} />, isDestructive: true, atEnd: true, onClick: NOOP },
];
const OPTIONS = [
  { label: 'First option', value: 'a' },
  { label: 'Second option', value: 'b' },
];

/** One labelled state of a component. `data-state` is what the browser spec looks for. */
export function State({ name, children }) {
  return (
    <div className='sf-gallery__state' data-state={name}>
      <p className='sf-gallery__state-name'>{name}</p>
      {children}
    </div>
  );
}

/** A SecretField with its own value, so Add, Replace and Cancel work in the gallery. */
function SecretDemo({ initial = '', startOpen = false, ...props }) {
  const [value, setValue] = useState(initial);
  const host = useRef(null);
  // The open state needs a click, as for a person: do it once on mount.
  useEffect(() => {
    if (startOpen) host.current?.querySelector('button')?.click();
  }, [startOpen]);
  return (
    <div ref={host}>
      <kit.SecretField label='Secret key' value={value} onChange={setValue} {...props} />
    </div>
  );
}

function SegmentedDemo({ label = 'Provider', options, ...props }) {
  const [value, setValue] = useState(options[0].value);
  return <kit.SegmentedChoice label={label} value={value} options={options} onChange={setValue} {...props} />;
}

const states = (list) => list.map(([name, node]) => <State key={name} name={name}>{node}</State>);

/** The states every field control shows. `props` are the control's own props. */
const field = (Control, props = {}) => () =>
  states([
    ['default', <Control label='Label' help='Help text' {...props} />],
    ['focus', <Control label='Label' {...props} />],
    ['disabled', <Control label='Label' disabled {...props} />],
    ['error', <Control label='Label' help='This value is not valid.' aria-invalid='true' className='has-error' {...props} />],
    ['empty', <Control label='Label' {...props} value={props.empty ?? ''} />],
    ['long text', <Control label={LONG} help={LONG} {...props} />],
  ]);

/** A button that opens a modal; the browser spec opens each "Open ..." button in turn. */
function Opener({ label, render }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <kit.Button variant='secondary' onClick={() => setOpen(true)}>{`Open ${label}`}</kit.Button>
      {open ? render(() => setOpen(false)) : null}
    </>
  );
}

const NARROW = { '--sf-data-table-min': '0px' };
const LOG_COLUMNS = [
  { key: 'when', label: 'When', width: '176px' },
  { key: 'level', label: 'Level', width: '120px', render: (row) => <kit.StatusBadge narrow tone={row.level === 'error' ? 'danger' : 'info'}>{row.level}</kit.StatusBadge> },
  { key: 'message', label: 'What happened' },
];
const LOG_ROWS = [
  { id: 1, when: '2026-12-01 08:00', level: 'info', message: 'Entry sent' },
  { id: 2, when: '2026-12-01 08:05', level: 'error', message: LONG },
];

const COLUMNS = [
  { key: 'name', title: 'Name' },
  { key: 'form', title: LONG },
  { key: 'status', title: 'Status', render: (_, row) => <kit.StatusChip tone={row.tone} label={row.status} /> },
];
const ROWS = [
  { id: 1, name: 'Ada Lovelace', form: 'Contact', status: 'Read', tone: 'success' },
  { id: 2, name: LONG, form: 'Newsletter', status: 'New', tone: 'warning' },
];

function ModalSection() {
  return states(
    ['small', 'medium', 'large'].map((size) => [
      size,
      <Opener
        label={`${size} modal`}
        render={(close) => (
          <kit.Modal title={`${size} modal`} size={size} onRequestClose={close}>
            <p>{LONG}</p>
          </kit.Modal>
        )}
      />,
    ])
  );
}

const confirmOpener = (label, props) => (
  <Opener label={label} render={(close) => <kit.ConfirmModal title='Delete this form?' message='This cannot be undone.' onConfirm={close} onCancel={close} {...props} />} />
);

function ConfirmUseSection() {
  const ask = kit.useConfirm();
  return states([
    ['default', <kit.Button variant='secondary' onClick={() => ask({ title: 'Delete this form?', message: LONG, destructive: true })}>Open useConfirm dialog</kit.Button>],
  ]);
}

function SettingsSaveSection() {
  kit.useSettingsSave({ hasChanges: false, onSave: NOOP, onDiscard: NOOP });
  return states([['default', <p>A hook with no output of its own: the save bar of Settings shows its result.</p>]]);
}

const notice = (status, text) => (
  <Notice status={status} isDismissible={false}>{text}</Notice>
);

const ANSWER = (key, label, value) => ({ key, label, value, after: null });
const ANSWER_ROWS = [ANSWER('date', 'Date', 'Friday, 22 January 2027'), ANSWER('guests', 'Guests', '40')];
const LONG_ROWS = [ANSWER('long', LONG, LONG)];
const ACTIVITY = [
  { key: 'save', tone: 'success', toneLabel: 'Succeeded', label: 'Entry saved', time: '10:42' },
  { key: 'hook', tone: 'danger', toneLabel: 'Failed', label: 'Webhook failed', time: '10:43', note: 'The address did not answer' },
];

export const SECTIONS = {
  EntryBar: () =>
    states([
      ['default', <kit.EntryBar onPrev={NOOP} onNext={NOOP} position={3} total={27} onOpen={NOOP} onClose={NOOP} />],
      ['disabled', <kit.EntryBar onPrev={NOOP} onNext={NOOP} canPrev={false} canNext={false} position={1} total={1} onClose={NOOP} />],
    ]),
  EntryHeader: () =>
    states([
      ['default', <kit.EntryHeader title='Sofia Lindqvist' avatarName='Sofia' email='sofia@example.com' phone='+1 555 0142' meta='Catering request · #209884'><kit.Button variant='primary'>Reply</kit.Button></kit.EntryHeader>],
      ['empty', <kit.EntryHeader title='Submission #7' />],
      ['long text', <div style={NARROW}><kit.EntryHeader title={LONG} meta={LONG} /></div>],
    ]),
  AnswerList: () =>
    states([
      ['default', <kit.AnswerList quote={ANSWER('message', 'What do you need?', 'A team lunch for about 40 people.')} groups={[{ key: 'event', title: 'The event', rows: ANSWER_ROWS }]} />],
      ['empty', <kit.AnswerList />],
      ['long text', <div style={NARROW}><kit.AnswerList groups={[{ key: 'long', title: LONG, rows: LONG_ROWS }]} /></div>],
    ]),
  StepAnswers: () =>
    states([
      ['default', <kit.StepAnswers steps={[{ key: 'a', title: 'Your workshop', rows: ANSWER_ROWS }, { key: 'b', title: 'Access needs', rows: [] }]} />],
      ['long text', <div style={NARROW}><kit.StepAnswers steps={[{ key: 'a', title: LONG, rows: LONG_ROWS }]} /></div>],
    ]),
  QuestionAnswers: () =>
    states([
      ['default', <kit.QuestionAnswers answered={2} groups={[{ key: 'all', rows: ANSWER_ROWS }]} />],
      ['empty', <kit.QuestionAnswers />],
      ['long text', <div style={NARROW}><kit.QuestionAnswers answered={1} groups={[{ key: 'all', rows: LONG_ROWS }]} /></div>],
    ]),
  ActivitySummary: () =>
    states([
      ['default', <kit.ActivitySummary steps={ACTIVITY} status={{ label: 'Completed', cls: 'sf-pill--success' }} onToggle={NOOP} />],
      ['compact', <kit.ActivitySummary compact steps={ACTIVITY} onToggle={NOOP} />],
      ['empty', <kit.ActivitySummary />],
      ['long text', <div style={NARROW}><kit.ActivitySummary steps={[{ key: 'x', tone: 'neutral', toneLabel: 'Skipped', label: LONG, note: LONG }]} /></div>],
    ]),
  Button: () =>
    states([
      ['default', <kit.Button variant='primary'>Save changes</kit.Button>],
      ['secondary', <kit.Button variant='secondary'>Cancel</kit.Button>],
      ['focus', <kit.Button variant='primary'>Focused</kit.Button>],
      ['disabled', <kit.Button variant='primary' disabled>Disabled</kit.Button>],
      ['error', <kit.Button variant='primary' isDestructive>Delete form</kit.Button>],
      ['loading', <kit.Button variant='primary' isBusy>Saving</kit.Button>],
      ['long text', <kit.Button variant='secondary'>{LONG}</kit.Button>],
    ]),
  IconButton: () =>
    states([
      ['default', <kit.IconButton icon={<Icon.Trash size={16} />} label='Delete' />],
      ['focus', <kit.IconButton icon={<Icon.Trash size={16} />} label='Delete' />],
      ['disabled', <kit.IconButton icon={<Icon.Trash size={16} />} label='Delete' disabled />],
      ['error', <kit.IconButton icon={<Icon.Trash size={16} />} label='Delete' isDestructive />],
    ]),
  TextControl: field(kit.TextControl, { onChange: NOOP }),
  TextareaControl: field(kit.TextareaControl, { onChange: NOOP }),
  NumberControl: field(kit.NumberControl, { onChange: NOOP }),
  SelectControl: field(kit.SelectControl, { onChange: NOOP, options: OPTIONS }),
  ComboboxControl: field(kit.ComboboxControl, { onChange: NOOP, options: OPTIONS, value: null, empty: null }),
  CheckboxControl: field(kit.CheckboxControl, { onChange: NOOP, empty: false }),
  RadioControl: field(kit.RadioControl, { onChange: NOOP, options: OPTIONS, selected: 'a', empty: undefined }),
  ToggleControl: field(kit.ToggleControl, { onChange: NOOP, empty: false }),
  DateTimePicker: () =>
    states([
      ['default', <kit.DateTimePicker currentDate='2026-12-01T10:00:00' onChange={NOOP} />],
      ['empty', <kit.DateTimePicker currentDate={null} onChange={NOOP} />],
    ]),
  ColorPicker: () =>
    states([
      ['default', <kit.ColorPicker color='#3a58df' onChange={NOOP} />],
    ]),
  BulkBar: () =>
    states([
      ['default', <kit.BulkBar count={2} selectedItems={[1, 2]} onClear={NOOP} actions={[{ key: 'del', label: 'Delete', icon: <Icon.Trash size={16} />, isDestructive: true, onClick: NOOP }, { key: 'read', label: 'Mark as read', onClick: NOOP }]} />],
      ['loading', <kit.BulkBar count={1} selectedItems={[1]} onClear={NOOP} actions={[{ key: 'read', label: 'Mark as read', busy: true, onClick: NOOP }]} />],
      ['long text', <kit.BulkBar count={1} selectedItems={[1]} onClear={NOOP} actions={[{ key: 'long', label: LONG, onClick: NOOP }]} />],
      ['list look', <kit.BulkBar look='list' count={2} total={4991} onSelectAll={NOOP} selectedItems={[1, 2]} onClear={NOOP} actions={LIST_BULK} />],
      ['list look, all selected', <kit.BulkBar look='list' allMatching count={4991} total={4991} selectedItems={[1, 2]} onClear={NOOP} actions={LIST_BULK} />],
      [
        'list look, compact',
        <kit.BulkBar look='list' compact count={2} total={4991} onSelectAll={NOOP} selectedItems={[1, 2]} onClear={NOOP} actions={LIST_BULK}>
          <kit.CheckboxControl className='sf-data-table__compact-all' checked={false} indeterminate onChange={NOOP} aria-label='Select all' />
        </kit.BulkBar>,
      ],
    ]),
  IconAction: () =>
    states([
      ['default', <kit.IconAction label='Delete' icon={<Icon.Trash size={16} />} onClick={NOOP} />],
      ['focus', <kit.IconAction label='Delete' icon={<Icon.Trash size={16} />} onClick={NOOP} />],
      ['disabled', <kit.IconAction label='Delete' icon={<Icon.Trash size={16} />} disabled onClick={NOOP} />],
      ['error', <kit.IconAction label='Delete' icon={<Icon.Trash size={16} />} isDestructive onClick={NOOP} />],
    ]),
  Card: () =>
    states([
      ['default', <kit.Card title='Card title' description='A short description of this card.' actions={<kit.Button variant='secondary'>Action</kit.Button>}><p>Body content.</p><p>A second row.</p></kit.Card>],
      ['focus', <kit.Card title='With a control'><kit.Button variant='primary'>Focused</kit.Button></kit.Card>],
      ['long text', <kit.Card title={LONG} description={LONG} actions={<kit.Button variant='secondary'>{LONG}</kit.Button>}><p>{LONG}</p></kit.Card>],
    ]),
  Field: () =>
    states([
      ['default', <kit.Field label='Label' help='Help text'><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field>],
      ['focus', <kit.Field label='Label'><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field>],
      ['disabled', <kit.Field label='Label' help='Help text'><kit.TextControl value='' onChange={NOOP} disabled __nextHasNoMarginBottom /></kit.Field>],
      ['error', <kit.Field label='Label' error='This value is not valid.' required><kit.TextControl value='x' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field>],
      ['empty', <kit.Field label='Label'><kit.SelectControl value='' options={OPTIONS} onChange={NOOP} __nextHasNoMarginBottom /></kit.Field>],
      ['long text', <kit.Field label={LONG} help={LONG}><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field>],
    ]),
  FieldGrid: () =>
    states([
      ['default', <kit.FieldGrid><kit.Field label='First' help='Help'><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field><kit.Field label='Second' help='Help'><kit.SelectControl value='a' options={OPTIONS} onChange={NOOP} __nextHasNoMarginBottom /></kit.Field></kit.FieldGrid>],
      ['wide', <kit.FieldGrid><kit.Field label='Spans both columns' wide><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field><kit.Field label='Half'><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field></kit.FieldGrid>],
      ['long text', <kit.FieldGrid><kit.Field label={LONG} help={LONG}><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field><kit.Field label={LONG} help={LONG}><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field></kit.FieldGrid>],
    ]),
  SwitchRow: () =>
    states([
      ['default', <kit.SwitchRow label='Enable the thing' help='What the switch does.' checked onChange={NOOP} />],
      ['focus', <kit.SwitchRow label='Enable the thing' help='What the switch does.' checked={false} onChange={NOOP} />],
      ['disabled', <kit.SwitchRow label='Enable the thing' help='What the switch does.' checked disabled onChange={NOOP} />],
      ['long text', <kit.SwitchRow label={LONG} help={LONG} checked onChange={NOOP} />],
    ]),
  AdvancedCard: () =>
    states([
      ['default', <kit.AdvancedCard><kit.Field label='Hidden until opened'><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field></kit.AdvancedCard>],
      ['focus', <kit.AdvancedCard title='Focused'><p>Body.</p></kit.AdvancedCard>],
      ['open', <kit.AdvancedCard defaultOpen><kit.Field label='Shown'><kit.TextControl value='' onChange={NOOP} __nextHasNoMarginBottom /></kit.Field></kit.AdvancedCard>],
      ['long text', <kit.AdvancedCard title={LONG}><p>{LONG}</p></kit.AdvancedCard>],
    ]),
  DangerZone: () =>
    states([
      ['default', <kit.DangerZone><p>Resetting restores every setting. This cannot be undone.</p><div><kit.Button variant='secondary' isDestructive>Reset all settings</kit.Button></div></kit.DangerZone>],
      ['focus', <kit.DangerZone><div><kit.Button variant='secondary' isDestructive>Reset all settings</kit.Button></div></kit.DangerZone>],
      ['long text', <kit.DangerZone><p>{LONG}</p><div><kit.Button variant='secondary' isDestructive>{LONG}</kit.Button></div></kit.DangerZone>],
    ]),
  Modal: ModalSection,
  ConfirmModal: () =>
    states([
      ['default', confirmOpener('default confirm', {})],
      ['error', confirmOpener('destructive confirm', { destructive: true, confirmLabel: 'Delete' })],
      ['loading', confirmOpener('failing confirm', { onConfirm: () => Promise.reject(new Error('The server said no.')) })],
      ['long text', confirmOpener('long text confirm', { title: LONG, message: LONG, notices: [LONG], confirmLabel: LONG })],
    ]),
  useConfirm: ConfirmUseSection,
  useNotices: () =>
    states([
      ['default', notice('info', 'Static info notice.')],
      ['success', <SnackbarList notices={[{ id: 'sf-gallery-snack', content: 'Settings saved.', explicitDismiss: true }]} onRemove={NOOP} />],
      ['error', notice('error', 'Static error notice.')],
      ['warning', notice('warning', 'Static warning notice.')],
      ['long text', notice('info', LONG)],
    ]),
  ReviewPrompt: () =>
    states([
      ['default', <kit.ReviewPrompt />],
      ['long text', <kit.ReviewPrompt title={LONG} text={LONG} rateLabel={LONG} />],
    ]),
  useSettingsSave: SettingsSaveSection,
  ListToolbar: () =>
    states([
      ['default', <kit.ListToolbar left={<kit.FilterSelect label='Form' hideLabelFromVision value='' options={OPTIONS} onChange={NOOP} />} right={<kit.SearchInput value='' onChange={NOOP} placeholder='Search' />} />],
      ['long text', <kit.ListToolbar left={<kit.FilterSelect label={LONG} hideLabelFromVision value='' options={[{ label: LONG, value: '' }]} onChange={NOOP} />} />],
    ]),
  ListTable: () =>
    states([
      ['default', <kit.ListTable columns={COLUMNS} rows={ROWS} />],
      ['loading', <kit.ListTable columns={COLUMNS} rows={[]} loading />],
      ['empty', <kit.ListTable columns={COLUMNS} rows={[]} empty='No entries yet.' />],
      ['error', <kit.ListTable columns={COLUMNS} rows={[]} empty={<kit.EmptyState title='Could not load entries' text='Try again in a moment.' />} />],
      ['list look', <kit.ListTable look='list' columns={COLUMNS} rows={ROWS} totalItems={120} currentPage={2} perPage={20} footer={<p>Footer note under the list.</p>} />],
      ['list look, many pages', <kit.ListTable look='list' columns={COLUMNS} rows={ROWS} totalItems={2400} currentPage={60} perPage={20} />],
      ['list look, narrow', <div style={NARROW}><kit.ListTable look='list' compact columns={COLUMNS} rows={ROWS} renderCompactRow={(row) => row.name} totalItems={240} currentPage={6} perPage={20} /></div>],
      ['list look, empty', <kit.ListTable look='list' columns={COLUMNS} rows={[]} empty='No entries yet.' footer={<p>Footer note under the list.</p>} />],
      ['list look, long text', <div style={NARROW}><kit.ListTable look='list' columns={COLUMNS} rows={ROWS} totalItems={120} currentPage={1} perPage={20} /></div>],
    ]),
  FilterSelect: () =>
    states([
      ['default', <kit.FilterSelect label='Form' value='' options={OPTIONS} onChange={NOOP} />],
      ['disabled', <kit.FilterSelect label='Form' value='' options={OPTIONS} disabled onChange={NOOP} />],
      ['long text', <kit.FilterSelect label={LONG} value='' options={[{ label: LONG, value: '' }]} onChange={NOOP} />],
    ]),
  SearchInput: () =>
    states([
      ['default', <kit.SearchInput value='' onChange={NOOP} placeholder='Search entries' />],
      ['long text', <kit.SearchInput value={LONG} onChange={NOOP} placeholder='Search' />],
    ]),
  Pagination: () =>
    states([
      ['default', <kit.Pagination page={2} perPage={20} total={95} onChange={NOOP} onPerPage={NOOP} />],
      ['empty', <kit.Pagination page={1} perPage={20} total={0} onChange={NOOP} onPerPage={NOOP} />],
    ]),
  PageNumbers: () =>
    states([
      ['default', <kit.PageNumbers page={1} total={12} onChange={NOOP} />],
      ['middle', <kit.PageNumbers page={6} total={12} onChange={NOOP} />],
      ['last page', <kit.PageNumbers page={12} total={12} onChange={NOOP} />],
      ['few pages', <kit.PageNumbers page={2} total={4} onChange={NOOP} />],
      ['narrow place', <kit.PageNumbers page={6} total={12} max={3} onChange={NOOP} />],
    ]),
  PanelHeader: () =>
    states([
      ['default', <kit.PanelHeader title='Ada Lovelace' meta='Contact form, 1 Dec 2026' />],
      ['long text', <kit.PanelHeader title={LONG} meta={LONG} />],
    ]),
  PanelActions: () =>
    states([
      ['default', <kit.PanelActions onClose={NOOP} onPrev={NOOP} onNext={NOOP} onDelete={NOOP} actions={[{ key: 'star', label: 'Star', onClick: NOOP }]} />],
      ['disabled', <kit.PanelActions onPrev={NOOP} onNext={NOOP} canPrev={false} canNext={false} onDelete={NOOP} deleteDisabled actions={[{ key: 'star', label: 'Star', disabled: true, onClick: NOOP }]} />],
      ['loading', <kit.PanelActions actions={[{ key: 'star', label: 'Star', busy: true, onClick: NOOP }]} />],
      ['long text', <kit.PanelActions actions={[{ key: 'long', label: LONG, onClick: NOOP }]} />],
    ]),
  SplitPanel: () =>
    states([
      ['default', <kit.SplitPanel open title='Ada Lovelace' meta='Contact form' list={<p>List side</p>}><p>Entry side</p></kit.SplitPanel>],
      ['empty', <kit.SplitPanel list={<p>List side, nothing selected</p>} />],
      ['long text', <kit.SplitPanel open title={LONG} meta={LONG} list={<p>List side</p>}><p>{LONG}</p></kit.SplitPanel>],
    ]),
  Avatar: () =>
    states([
      ['default', <kit.Avatar name='Ada' />],
      ['empty', <kit.Avatar name='' />],
    ]),
  StatusChip: () =>
    states([
      ['default', <kit.StatusChip label='Read' />],
      ['success', <kit.StatusChip tone='success' label='Sent' />],
      ['warning', <kit.StatusChip tone='warning' label='Pending' />],
      ['error', <kit.StatusChip tone='danger' label='Failed' />],
      ['long text', <kit.StatusChip label={LONG} />],
    ]),
  RelativeTime: () =>
    states([
      ['default', <kit.RelativeTime date='2026-12-01T08:00:00Z' />],
      ['empty', <kit.RelativeTime date='' />],
    ]),
  EmptyState: () =>
    states([
      ['default', <kit.EmptyState title='No entries yet' text='Entries show up here.' action={<kit.Button variant='primary'>Create a form</kit.Button>} />],
      ['long text', <kit.EmptyState title={LONG} text={LONG} />],
    ]),
  InlineNotice: () =>
    states([
      ['info', <kit.InlineNotice status='info'>Your changes apply to every form.</kit.InlineNotice>],
      ['success', <kit.InlineNotice status='success'>Test email sent.</kit.InlineNotice>],
      ['warning', <kit.InlineNotice status='warning'>The sender domain does not match your site domain.</kit.InlineNotice>],
      ['error', <kit.InlineNotice status='error'>Failed to send test email.</kit.InlineNotice>],
      ['with actions', <kit.InlineNotice status='info' title='Heads up' actions={<kit.Button variant='secondary'>Learn more</kit.Button>}>Something to know.</kit.InlineNotice>],
      ['long text', <kit.InlineNotice status='warning'>{LONG}</kit.InlineNotice>],
    ]),
  SecretField: () =>
    states([
      ['default', <SecretDemo initial='********' help='Shown only to you.' />],
      ['empty', <SecretDemo help='Add the key from your provider.' />],
      ['focus', <SecretDemo initial='********' />],
      ['open', <SecretDemo startOpen />],
      ['open with Generate', <SecretDemo startOpen generate={() => '0123456789abcdef0123456789abcdef01234567'} />],
      ['unreadable', <SecretDemo unreadableMessage='Your secret key could not be read. Please enter it again.' />],
      ['error', <SecretDemo initial='********' error='This key is not valid.' />],
      ['long text', <SecretDemo initial='********' help={LONG} label={LONG} replaceLabel={LONG} />],
    ]),
  SegmentedChoice: () =>
    states([
      ['default', <SegmentedDemo options={[{ value: 'a', label: 'Google reCAPTCHA' }, { value: 'b', label: 'hCaptcha' }, { value: 'c', label: 'Cloudflare Turnstile' }]} />],
      ['focus', <SegmentedDemo options={OPTIONS} />],
      ['disabled', <SegmentedDemo options={OPTIONS} disabled />],
      ['long text', <SegmentedDemo label={LONG} options={[{ value: 'a', label: LONG }, { value: 'b', label: LONG }]} />],
    ]),
  DataTable: () =>
    states([
      ['default', <div style={NARROW}><kit.DataTable caption='Log' columns={LOG_COLUMNS} rows={LOG_ROWS} onRowClick={NOOP} /></div>],
      ['loading', <div style={NARROW}><kit.DataTable caption='Log' columns={LOG_COLUMNS} loading /></div>],
      ['empty', <div style={NARROW}><kit.DataTable caption='Log' columns={LOG_COLUMNS} rows={[]} empty={<kit.EmptyState title='Nothing here yet.' />} /></div>],
      ['long text', <div style={NARROW}><kit.DataTable caption='Log' columns={LOG_COLUMNS} rows={[{ id: 1, when: '2026-12-01 08:00', level: 'error', message: LONG.repeat(3) }]} onRowClick={NOOP} /></div>],
    ]),
  StatusBadge: () =>
    states([
      ['default', <kit.StatusBadge>Neutral</kit.StatusBadge>],
      ['tones', <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{['info', 'success', 'warning', 'danger'].map((tone) => <kit.StatusBadge key={tone} tone={tone}>{tone}</kit.StatusBadge>)}</div>],
      ['narrow side by side', <div style={{ display: 'flex', gap: 8 }}><kit.StatusBadge narrow tone='info'>Info</kit.StatusBadge><kit.StatusBadge narrow tone='warning'>Warning</kit.StatusBadge><kit.StatusBadge narrow tone='danger'>Error</kit.StatusBadge></div>],
      ['long text', <kit.StatusBadge>{LONG}</kit.StatusBadge>],
    ]),
  KeyValueList: () =>
    states([
      ['default', <kit.KeyValueList items={[{ label: 'When', value: '2026-12-01 08:00' }, { label: 'Level', value: 'Error' }]} />],
      ['empty', <kit.KeyValueList items={[{ label: 'When', value: '' }]} />],
      ['long text', <kit.KeyValueList items={[{ label: LONG, value: LONG.repeat(3) }]} />],
    ]),
  CodeBlock: () =>
    states([
      ['default', <kit.CodeBlock label='Response' code={'{"ok": true}'} />],
      ['empty', <kit.CodeBlock label='Response' code='' />],
      ['long text', <kit.CodeBlock label='Error' code={Array.from({ length: 30 }, (_, i) => `line ${i + 1} ${LONG}`).join('\n')} />],
    ]),
  SectionTabs: () =>
    states([
      ['default', <kit.SectionTabs label='Logs' value='a' items={[{ id: 'a', label: 'Activity', content: <p>Activity body</p> }, { id: 'b', label: 'Webhooks', content: <p>Webhooks body</p> }, { id: 'c', label: 'API', content: <p>API body</p> }]} />],
      ['many tabs overflow', <div style={NARROW}><kit.SectionTabs label='Logs' value='a' items={Array.from({ length: 10 }, (_, i) => ({ id: `t${i}`, label: `Section number ${i + 1}`, content: <p>Body</p> })).map((t, i) => (i === 0 ? { ...t, id: 'a' } : t))} /></div>],
      ['long text', <div style={NARROW}><kit.SectionTabs label='Logs' value='a' items={[{ id: 'a', label: LONG, content: <p>Body</p> }, { id: 'b', label: 'Webhooks', content: <p>Body</p> }]} /></div>],
    ]),
  FilterBar: () =>
    states([
      ['default', <kit.FilterBar filters={[{ id: 'level', label: 'Level', value: '', options: OPTIONS, onChange: NOOP }, { id: 'form', label: 'Form', value: '', options: OPTIONS, onChange: NOOP }]} />],
      ['long text', <div style={NARROW}><kit.FilterBar filters={[{ id: 'level', label: LONG, value: '', options: OPTIONS, onChange: NOOP }]} /></div>],
      ['stacked', <kit.FilterBar layout='stacked' filters={STACKED_FILTERS} />],
      ['stacked with clear', <kit.FilterBar layout='stacked' onClear={NOOP} filters={STACKED_FILTERS} />],
      ['stacked disabled', <kit.FilterBar layout='stacked' filters={STACKED_FILTERS.slice(1).map((f) => ({ ...f, disabled: true }))} />],
      ['stacked long text', <div style={NARROW}><kit.FilterBar layout='stacked' onClear={NOOP} clearLabel={LONG} filters={STACKED_FILTERS.map((f) => ({ ...f, label: LONG }))} /></div>],
    ]),
  RowMenu: () =>
    states([
      ['default', <kit.RowMenu label='More actions for entry #7' items={[{ key: 'view', label: 'View', onClick: NOOP }, { key: 'flag', label: 'Flag', onClick: NOOP }, { key: 'trash', label: 'Move to Trash', isDestructive: true, onClick: NOOP }]} />],
      ['focus', <kit.RowMenu label='More actions for entry #8' items={[{ key: 'view', label: 'View', onClick: NOOP }]} />],
      ['disabled', <kit.RowMenu label='More actions for entry #9' items={[{ key: 'view', label: 'View', onClick: NOOP }, { key: 'flag', label: 'Flag', disabled: true }]} />],
      ['busy', <kit.RowMenu label='More actions for entry #10' busy items={[{ key: 'view', label: 'View', onClick: NOOP }]} />],
      ['empty', <p>No items: the menu draws nothing.<kit.RowMenu items={[false, null]} /></p>],
      ['long text', <kit.RowMenu label={LONG} items={[{ key: 'long', label: LONG, onClick: NOOP }]} />],
    ]),
  ActiveFilters: () =>
    states([
      ['default', <kit.ActiveFilters items={[{ key: 'form', label: 'Form', value: 'Contact (#4)', onRemove: NOOP }, { key: 'range', label: 'Date Range', value: 'Last 7 days', onRemove: NOOP }]} onClear={NOOP} />],
      ['without clear', <kit.ActiveFilters items={[{ key: 'form', label: 'Form', value: 'Contact (#4)', onRemove: NOOP }]} />],
      ['empty', <p>No filters: nothing is drawn below.<kit.ActiveFilters items={[]} onClear={NOOP} /></p>],
      ['long text', <div style={NARROW}><kit.ActiveFilters items={[{ key: 'form', label: LONG, value: LONG, onRemove: NOOP }]} onClear={NOOP} /></div>],
    ]),
  RadioCards: () =>
    states([
      ['default', <kit.RadioCards label='Plugin' options={CARDS} value='cf7' onChange={NOOP} />],
      ['focus', <kit.RadioCards label='Plugin' options={CARDS} value='cf7' onChange={NOOP} />],
      ['selected', <kit.RadioCards label='Plugin' options={CARDS} value='gf' onChange={NOOP} />],
      ['disabled', <kit.RadioCards label='Plugin' options={CARDS.map((o) => ({ ...o, disabled: true }))} value='cf7' onChange={NOOP} />],
      ['error', <kit.RadioCards label='Plugin' options={CARDS} value='' onChange={NOOP} />],
      ['long text', <kit.RadioCards label={LONG} options={[{ value: 'a', label: LONG, description: LONG }, { value: 'b', label: 'Short' }]} value='a' columns={2} onChange={NOOP} />],
    ]),
  DropZone: () =>
    states([
      ['default', <kit.DropZone help='Upload the export file.' buttonLabel='Choose export file' accept='.json' onFile={NOOP} />],
      ['focus', <kit.DropZone help='Upload the export file.' buttonLabel='Choose export file' accept='.json' onFile={NOOP} />],
      ['disabled', <kit.DropZone help='Upload the export file.' buttonLabel='Choose export file' accept='.json' disabled onFile={NOOP} />],
      ['long text', <kit.DropZone help={LONG} buttonLabel={LONG} accept='.json' onFile={NOOP} />],
    ]),
  ProgressBar: () =>
    states([
      ['default', <kit.ProgressBar value={2} max={5} label='Importing 2 of 5' />],
      ['empty', <kit.ProgressBar value={0} max={5} label='Importing 1 of 5' />],
      ['disabled', <kit.ProgressBar value={5} max={5} label='Importing 5 of 5' />],
      ['long text', <kit.ProgressBar value={3} max={5} label={LONG} />],
    ]),
};

const STACKED_FILTERS = [
  { id: 'form', type: 'combobox', label: 'Form', value: 'a', options: OPTIONS, onChange: NOOP },
  { id: 'range', type: 'select', label: 'Date Range', value: 'a', options: OPTIONS, onChange: NOOP },
  { id: 'field', type: 'text', label: 'Search responses', value: '', placeholder: 'e.g. john@example.com', onChange: NOOP },
];
const CARDS = [
  { value: 'cf7', label: 'Contact Form 7', description: '2 forms' },
  { value: 'gf', label: 'Gravity Forms', description: '1 form' },
  { value: 'ff', label: 'Fluent Forms', description: 'No forms found', disabled: true },
];
