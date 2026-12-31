import { submissionStatus } from '../utils/submissionStatus';
import { displayItems, displayLabel, displayRow, displayText } from '../utils/entryDisplay';
import { nextReviewStatus } from '../utils/entryStatus';
import { isOn } from '../utils/isOn';
import { adminLabel } from '../../shared/fieldDisplay';
import { structuralType } from '../../shared/formType';
import { useState, useEffect, useRef } from '@wordpress/element';
import {
  Notice,
  TabPanel,
  __experimentalConfirmDialog as ConfirmDialog,
  DropdownMenu,
  MenuGroup,
  MenuItem,
} from '@wordpress/components';
import { Button, ToggleControl, TextareaControl } from '../ui/controls';
import { dispatch } from '@wordpress/data';
import { useNavigate } from 'react-router-dom';
import { __, _n, sprintf } from '@wordpress/i18n';
import AdminShell from '../components/AdminShell';
import { apiClient, useSettings } from '../data';
import { deletesPermanently } from '../utils/deleteBehavior';
import Icon from '../ui/Icon';
import { isSafeHref } from '../components/integrations/ConnectionSteps';
import EmailActionDetails from '../components/EmailActionDetails';
import ExtensionSlot from '../components/ExtensionSlot';
import { getSlotItems } from '../../shared/extend';
import { formatSiteDateTime, siteDateTitle } from '../utils/formatDate';
import {
  ActivitySummary,
  AnswerList,
  EntryHeader,
  EntryShell,
  IconAction,
  PanelActions,
  QuestionAnswers,
  StepAnswers,
} from '../ui/kit';
import { layoutAnswers } from '../utils/entryAnswers';
import './SubmissionDetailPage.scss';

// ─── Pipeline timeline helpers ──────────────────────────────────────────────

const ACTION_META = {
  save:    { iconName: 'Database', label: __( 'Store Submission', 'subtleforms' ) },
  email:   { iconName: 'Mail',     label: __( 'Send Email', 'subtleforms' ) },
  webhook: { iconName: 'Zap',      label: __( 'Call Webhook', 'subtleforms' ) },
  email_marketing: { iconName: 'Mail',     label: __( 'Email Marketing', 'subtleforms' ) },
  mailchimp: { iconName: 'Mail',     label: __( 'Mailchimp', 'subtleforms' ) },
  brevo:     { iconName: 'Mail',     label: __( 'Brevo', 'subtleforms' ) },
  kit:       { iconName: 'Mail',     label: __( 'Kit', 'subtleforms' ) },
  crm:     { iconName: 'Users',    label: __( 'CRM', 'subtleforms' ) },
  pdf:     { iconName: 'FileText', label: __( 'Entry PDF', 'subtleforms' ) },
};

const getActionMeta = ( actionType ) =>
  ACTION_META[ actionType ] || { iconName: 'Settings', label: actionType || __( 'Step', 'subtleforms' ) };

/** Group log rows into per-step objects, preserving order of first appearance. */
const buildTimeline = ( logs ) => {
  const map = new Map();
  logs.forEach( ( log ) => {
    const ctx    = log.context  || {};
    const stepId = ctx.step_id || '__unknown__';
    if ( ! map.has( stepId ) ) {
      map.set( stepId, {
        stepId,
        actionType: ctx.action_type || stepId,
        entries:    [],
      } );
    }
    map.get( stepId ).entries.push( {
      status:    ctx.status  || '',
      level:     log.level,
      data:      ctx.data    || {},
      error:     ctx.error   || null,
      createdAt: log.created_at,
    } );
  } );
  return Array.from( map.values() );
};

/** Derive overall step status from its entries (last non-started + non-async). */
const stepStatus = ( entries ) => {
  const main = entries.filter(
    ( e ) => e.status !== 'started' && ! e.status.startsWith( 'async_' )
  );
  return main.length ? main[ main.length - 1 ].status : 'started';
};

/** Readable text for skip reasons the pipeline stores as a code. */
const SKIP_REASON_TEXT = {
  conditions_not_met: __( 'Its conditions did not match this entry.', 'subtleforms' ),
};

/** The reason a step was skipped: a known code reads as text, any other reason shows its stored message. */
export const skipReasonText = ( reason ) => ( reason ? SKIP_REASON_TEXT[ reason ] || String( reason ) : '' );

const STATUS_LABEL = {
  succeeded: __( 'Succeeded', 'subtleforms' ),
  failed: __( 'Failed', 'subtleforms' ),
  skipped: __( 'Skipped', 'subtleforms' ),
  started: __( 'Started', 'subtleforms' ),
  async_completed: __( 'Completed', 'subtleforms' ),
  async_failed: __( 'Failed', 'subtleforms' ),
};

const TONES = {
  succeeded: 'success',
  async_completed: 'success',
  failed: 'danger',
  async_failed: 'danger',
  skipped: 'neutral',
  started: 'info',
};

/** One line of "What happened next" for a pipeline step. */
const summaryLine = ( step ) => {
  const main = step.entries.filter( ( e ) => e.status !== 'started' && ! e.status.startsWith( 'async_' ) );
  const last = main[ main.length - 1 ] || step.entries[ 0 ];
  // A later delivery failure is the news, even when the step itself was queued.
  const late = step.entries.find( ( e ) => e.status === 'async_failed' );
  const status = late ? 'async_failed' : stepStatus( step.entries );
  const source = late || last;
  const { label } = getActionMeta( step.actionType );
  const error = source.error || '';
  return {
    key: step.stepId,
    tone: TONES[ status ] || 'info',
    toneLabel: STATUS_LABEL[ status ] || status,
    label:
      TONES[ status ] === 'danger'
        ? sprintf( /* translators: %s: step name */ __( '%s failed', 'subtleforms' ), label )
        : status === 'skipped'
        ? sprintf( /* translators: %s: step name */ __( '%s skipped', 'subtleforms' ), label )
        : label,
    time: formatSiteDateTime( source.createdAt ),
    timeTitle: siteDateTitle( source.createdAt ),
    note: status === 'skipped' ? skipReasonText( error ) : error,
  };
};

/** Stars and "4 of 5" for a rating answer; null when the value is not one. */
const ratingStars = ( field, value ) => {
  const max = Number( field?.config?.max ?? field?.max ) || 5;
  const score = Number( value );
  if ( ! Number.isInteger( score ) || score < 0 || score > max ) return null;
  return (
    <span className='sf-answers__rating'>
      { Array.from( { length: max }, ( _, i ) => (
        <Icon.Star key={ i } size={ 18 } className={ i < score ? 'is-on' : 'is-off' } aria-hidden='true' />
      ) ) }
      <span>{ sprintf( /* translators: 1: rating, 2: highest rating */ __( '%1$d of %2$d', 'subtleforms' ), score, max ) }</span>
    </span>
  );
};

/** A single pipeline step card showing dispatch + async completion. */
export const PipelineStepCard = ( { step } ) => {
  const [ open, setOpen ] = useState( false );
  const { iconName, label } = getActionMeta( step.actionType );
  const StepIcon = Icon[ iconName ] || Icon.Settings;
  const mainEntries  = step.entries.filter(
    ( e ) => ! e.status.startsWith( 'async_' ) && e.status !== 'started'
  );
  const asyncEntries = step.entries.filter( ( e ) => e.status.startsWith( 'async_' ) );
  const mainEntry    = mainEntries[ mainEntries.length - 1 ] || step.entries[ 0 ];
  const status       = stepStatus( step.entries );
  // A service can hand back a link to the record it made ("Open in HubSpot").
  const linkUrl      = mainEntry && isSafeHref( mainEntry.data.link_url ) ? mainEntry.data.link_url : '';
  const linkLabel    = String( mainEntry?.data?.link_label || __( 'Open in the service', 'subtleforms' ) );
  const SHOWN_AS_LINK = [ 'summary', 'link_url', 'link_label' ];
  const hasData      = mainEntry && ( linkUrl !== '' || Object.keys( mainEntry.data ).some( ( k ) => ! SHOWN_AS_LINK.includes( k ) ) );
  const hasAsync     = asyncEntries.length > 0;

  return (
    <div className={ `sf-pipe-step sf-pipe-step--${ status }` }>
      {/* Header row */}
      <div
        className={ `sf-pipe-step__head${ hasData || hasAsync ? ' sf-pipe-step__head--clickable' : '' }` }
        onClick={ () => ( hasData || hasAsync ) && setOpen( ( v ) => ! v ) }
        role={ hasData || hasAsync ? 'button' : undefined }
        tabIndex={ hasData || hasAsync ? 0 : undefined }
        onKeyDown={ ( e ) => e.key === 'Enter' && ( hasData || hasAsync ) && setOpen( ( v ) => ! v ) }
      >
        <span className='sf-pipe-step__icon' aria-hidden='true'><StepIcon size={ 14 } strokeWidth={ 2 } /></span>
        <span className='sf-pipe-step__label'>{ label }</span>
        <span className='sf-pipe-step__stepid'>{ step.stepId }</span>
        { mainEntry?.data?.summary && (
          <span className='sf-pipe-step__summary'>{ String( mainEntry.data.summary ) }</span>
        ) }
        <span className={ `sf-pipe-status sf-pipe-status--${ status }` }>
          { STATUS_LABEL[ status ] || status }
        </span>
        { mainEntry && (
          <span className='sf-pipe-step__time' title={ siteDateTitle( mainEntry.createdAt ) }>{ formatSiteDateTime( mainEntry.createdAt ) }</span>
        ) }
        { ( hasData || hasAsync ) && (
          <span className='sf-pipe-step__toggle' aria-hidden='true'>
            { open ? '▲' : '▼' }
          </span>
        ) }
      </div>

      { status === 'skipped' && mainEntry && mainEntry.error && (
        <p className='sf-pipe-step__skip-note'>{ skipReasonText( mainEntry.error ) }</p>
      ) }

      {/* A step that ran with a note, such as notification conditions nobody checked */}
      { status === 'succeeded' && mainEntry && mainEntry.error && (
        <p className='sf-pipe-step__skip-note'>{ mainEntry.error }</p>
      ) }

      {/* Expandable body */}
      { open && (
        <div className='sf-pipe-step__body'>
          { hasData && (
            <div className='sf-pipe-step__section'>
              <div className='sf-pipe-step__section-title'>
                { __( 'Action details', 'subtleforms' ) }
              </div>
              { linkUrl && (
                <p className='sf-pipe-step__open'>
                  <a href={ linkUrl } target='_blank' rel='noopener noreferrer'>
                    { linkLabel }
                    <span className='sf-sr-only'> { __( '(opens in a new tab)', 'subtleforms' ) }</span>
                  </a>
                </p>
              ) }
              { step.actionType === 'email' ? (
                <EmailActionDetails data={ Object.fromEntries( Object.entries( mainEntry.data ).filter( ( [ k ] ) => ! SHOWN_AS_LINK.includes( k ) ) ) } />
              ) : (
              <dl className='sf-pipe-data'>
                { Object.entries( mainEntry.data ).filter( ( [ k ] ) => ! SHOWN_AS_LINK.includes( k ) ).map( ( [ k, v ] ) => (
                  <div key={ k } className='sf-pipe-data__row'>
                    <dt className='sf-pipe-data__key'>{ k.replace( /_/g, ' ' ) }</dt>
                    <dd className='sf-pipe-data__val'>
                      { Array.isArray( v )
                        ? v.join( ', ' )
                        : typeof v === 'boolean'
                        ? ( v ? 'Yes' : 'No' )
                        : String( v ) }
                    </dd>
                  </div>
                ) ) }
              </dl>
              ) }
            </div>
          ) }

          { mainEntry && mainEntry.error && status !== 'skipped' && status !== 'succeeded' && (
            <div className='sf-pipe-step__section sf-pipe-step__section--error'>
              <div className='sf-pipe-step__section-title'>{ __( 'Error', 'subtleforms' ) }</div>
              <p className='sf-pipe-error-msg'>{ mainEntry.error }</p>
            </div>
          ) }

          { hasAsync && asyncEntries.map( ( ae, idx ) => (
            <div key={ idx } className='sf-pipe-step__section sf-pipe-step__section--async'>
              <div className='sf-pipe-step__section-title sf-pipe-step__section-title--async'>
                <span aria-hidden='true'>↓</span>
                &nbsp;{ ae.status === 'async_completed'
                  ? __( 'Async result', 'subtleforms' )
                  : __( 'Async failure', 'subtleforms' ) }
              </div>
              <dl className='sf-pipe-data'>
                { Object.entries( ae.data ).map( ( [ k, v ] ) => (
                  <div key={ k } className='sf-pipe-data__row'>
                    <dt className='sf-pipe-data__key'>{ k.replace( /_/g, ' ' ) }</dt>
                    <dd className={ `sf-pipe-data__val${ k === 'http_status' && Number( v ) >= 400 ? ' sf-pipe-data__val--error' : '' }` }>
                      { Array.isArray( v )
                        ? v.join( ', ' )
                        : typeof v === 'boolean'
                        ? ( v ? 'Yes' : 'No' )
                        : String( v ) }
                    </dd>
                  </div>
                ) ) }
                { ae.error && (
                  <div className='sf-pipe-data__row'>
                    <dt className='sf-pipe-data__key'>{ __( 'error', 'subtleforms' ) }</dt>
                    <dd className='sf-pipe-data__val sf-pipe-data__val--error'>{ ae.error }</dd>
                  </div>
                ) }
              </dl>
              <span className='sf-pipe-step__async-time' title={ siteDateTitle( ae.createdAt ) }>{ formatSiteDateTime( ae.createdAt ) }</span>
            </div>
          ) ) }
        </div>
      ) }
    </div>
  );
};

/**
 * Recursively render object or array values in a readable format
 * @param {any} data - The data to render
 * @returns JSX.Element
 */
const renderReadableData = (data) => {
  // Handle arrays
  if (Array.isArray(data)) {
    return (
      <ul className="sf-submission-field__list">
        {data.map((item, index) => (
          <li key={index}>{renderReadableData(item)}</li>
        ))}
      </ul>
    );
  }

  // Handle objects
  if (typeof data === 'object' && data !== null) {
    return (
      <div className="sf-submission-field__object">
        {Object.entries(data).map(([key, val]) => (
          <div key={key} className="sf-submission-field__row">
            <strong className="sf-submission-field__key">
              {key.replace(/_/g, ' ')}:
            </strong>{' '}
            <span className="sf-submission-field__value">
              {renderReadableData(val)}
            </span>
          </div>
        ))}
      </div>
    );
  }

  // Primitive values
  return <span>{String(data)}</span>;
};

/**
 * Repeater answer (2.3.1): one row per group, one column per child field.
 */
export function RepeaterTable( { node, groups, submissionId, display } ) {
  const children = ( Array.isArray( node?.children ) && node.children.length ? node.children : node?.fields || [] )
    .filter( ( c ) => c && ( c.config?.key || c.key ) );
  // Column names and cell text come from the server formatter when sent.
  const columns = Array.isArray( display?.columns ) && display.columns.length
    ? display.columns
    : children.length
      ? children.map( ( c ) => ( { key: c.config?.key || c.key, label: adminLabel( c ) } ) )
      : Array.from( new Set( groups.flatMap( ( g ) => Object.keys( g || {} ) ) ) ).map( ( k ) => ( { key: k, label: k } ) );
  const cell = ( v, i, key ) => {
    if ( v === undefined || v === null || v === '' ) return '';
    if ( isSignatureImage( v ) ) return <img className='sf-answers__signature' src={ v } alt={ __( 'Signature', 'subtleforms' ) } />;
    // Files uploaded in a group get download links like any other upload (FA-03).
    if ( isFileList( v ) ) return <FileLinks files={ v } submissionId={ submissionId } />;
    const text = display?.cells?.[ i ]?.[ key ];
    if ( typeof text === 'string' ) return text;
    if ( Array.isArray( v ) ) return v.map( ( x ) => ( x && typeof x === 'object' ? x.label || JSON.stringify( x ) : String( x ) ) ).join( ', ' );
    if ( typeof v === 'object' ) return Object.values( v ).filter( Boolean ).join( ' ' );
    return String( v );
  };
  return (
    <div className='sf-answers__repeater'>
      <table className='sf-answers__repeater-table'>
        <thead>
          <tr>
            <th scope='col'>#</th>
            { columns.map( ( c ) => <th key={ c.key } scope='col'>{ c.label }</th> ) }
          </tr>
        </thead>
        <tbody>
          { groups.map( ( g, i ) => (
            <tr key={ i }>
              <th scope='row'>{ i + 1 }</th>
              { columns.map( ( c ) => <td key={ c.key }>{ cell( g?.[ c.key ], i, c.key ) }</td> ) }
            </tr>
          ) ) }
        </tbody>
      </table>
    </div>
  );
}

/**
 * Whether an answer is a drawn signature (a PNG or JPEG data URI). Only this
 * exact shape is ever used as an image source (2.3.3).
 */
export function isSignatureImage( value ) {
  return typeof value === 'string' && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test( value );
}

/**
 * Whether an answer is a list of uploaded files ({ id, name, size }).
 */
function isFileList( value ) {
  return (
    Array.isArray( value ) &&
    value.length > 0 &&
    value.every( ( v ) => v && typeof v === 'object' && /^[a-f0-9]{32}$/.test( String( v.id || '' ) ) && 'name' in v )
  );
}

/**
 * Download links for uploaded files. Files are served by wp-admin with a
 * nonce check, never from a public URL.
 */
function FileLinks( { files, submissionId } ) {
  const admin = window.subtleformsAdmin || {};
  const base = String( admin.ajaxUrl || '/wp-admin/admin-ajax.php' ).replace( /admin-ajax\.php.*$/, 'admin-post.php' );
  const size = ( n ) => {
    const b = Number( n ) || 0;
    if ( b >= 1048576 ) return `${ ( b / 1048576 ).toFixed( 1 ) } MB`;
    if ( b >= 1024 ) return `${ Math.round( b / 1024 ) } KB`;
    return `${ b } B`;
  };
  return (
    <ul className='sf-answers__files'>
      { files.map( ( f ) => {
        const url = `${ base }?action=subtleforms_file&entry=${ encodeURIComponent( submissionId ) }&file=${ encodeURIComponent( f.id ) }${ admin.fileNonce ? `&_wpnonce=${ encodeURIComponent( admin.fileNonce ) }` : '' }`;
        return (
          <li key={ f.id }>
            <a href={ url }>
              <Icon.DownloadCloud size={ 14 } aria-hidden='true' />
              { String( f.name ) }
            </a>
            <span className='sf-answers__file-size'>{ size( f.size ) }</span>
          </li>
        );
      } ) }
    </ul>
  );
}

export default function SubmissionDetailPage({ submissionId, onBack, formId, embedded = false, onBrowse = null, onEntryChanged = null, onEntryUpdated = null, listPatch = null }) {
  const routerNavigate = useNavigate();
  const [submission, setSubmission] = useState(null);
  const [logs, setLogs] = useState([]);
  const [adjacent, setAdjacent] = useState({ next: null, prev: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const [showTechnical, setShowTechnical] = useState(false);
  const [updating, setUpdating] = useState(false);
  const requestRef = useRef(0);
  // The activity log is closed until asked for.
  const [logOpen, setLogOpen] = useState(false);
  const logHeadingRef = useRef(null);
  const logButtonRef = useRef(null);
  const logFocusRef = useRef(false);
  useEffect(() => {
    if (!logFocusRef.current) return;
    logFocusRef.current = false;
    (logOpen ? logHeadingRef : logButtonRef).current?.focus();
  }, [logOpen]);
  const toggleLog = () => {
    logFocusRef.current = true;
    setLogOpen((open) => !open);
  };

  useEffect(() => {
    loadSubmission();
  }, [submissionId]);

  // A change made to this entry in the list (its star) shows in the panel.
  useEffect(() => {
    if (!listPatch) return;
    setSubmission((current) =>
      current && String(current.id) === String(listPatch.id) ? { ...current, ...listPatch.patch } : current
    );
  }, [listPatch]);

  const loadSubmission = async () => {
    const requestId = ++requestRef.current;
    // Keep the previous entry on screen while the next one loads, so the
    // pane does not collapse to a spinner between Previous and Next.
    // A different entry must not keep showing the previous person's answers.
    if (!submission || String(submission.id) !== String(submissionId)) {
      setLoading(true);
      setLogOpen(false);
    }
    setError(null);
    setConfirmResend(false);
    setConfirmDelete(false);

    try {
      const [subData, logsData, adjData] = await Promise.all([
        apiClient.get(`/submissions/${submissionId}`),
        apiClient.get(`/submissions/${submissionId}/logs`),
        onBrowse
          ? Promise.resolve(null)
          : apiClient.get(
              `/submissions/${submissionId}/adjacent${
                formId ? `?form_id=${formId}` : ''
              }`
            ),
      ]);
      // Opening an unread entry marks it read on the server. Tell the list,
      // once, so the Unread count and the row follow (issue 130). This holds
      // even when a newer load has replaced this one on screen: only this
      // response says the entry was unread, and the server change happened.
      const loaded = subData && subData.data ? subData.data : subData;
      if (loaded && loaded.marked_read === true) {
        onEntryUpdated?.({ ...loaded, is_read: 0 }, loaded);
      }
      if (requestId !== requestRef.current) {
        return;
      }

      // ApiResponse wraps payloads in { data: ... } for consistency. Unwrap if present.
      setSubmission(loaded);
      setLogs(
        Array.isArray(logsData)
          ? logsData
          : Array.isArray(logsData?.data)
          ? logsData.data
          : []
      );
      setAdjacent(adjData && adjData.data ? adjData.data : adjData);
    } catch (err) {
      if (requestId !== requestRef.current) {
        return;
      }
      setError(__('Failed to load submission', 'subtleforms'));
    } finally {
      if (requestId === requestRef.current) {
        setLoading(false);
      }
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!submission) return;

    setUpdating(true);
    try {
      await apiClient.put(`/submissions/${submission.id}`, { status: newStatus });
      setSubmission({ ...submission, status: newStatus });
      onEntryUpdated?.(submission, { ...submission, status: newStatus });
    } catch (err) {
      setError(__('Failed to update status', 'subtleforms'));
    } finally {
      setUpdating(false);
    }
  };

  // Read state lives in is_read; status is the pipeline result.
  const handleReadToggle = async () => {
    if (!submission) return;
    const nextRead = parseInt(submission.is_read, 10) === 1 ? 0 : 1;
    setUpdating(true);
    try {
      await apiClient.put(`/submissions/${submission.id}`, { is_read: nextRead });
      setSubmission({ ...submission, is_read: nextRead });
      onEntryUpdated?.(submission, { ...submission, is_read: nextRead });
    } catch (err) {
      setError(__('Failed to update status', 'subtleforms'));
    } finally {
      setUpdating(false);
    }
  };

  // Star (2.3.0).
  const handleStarToggle = async () => {
    if (!submission) return;
    const next = isOn(submission.starred) ? 0 : 1;
    setUpdating(true);
    try {
      await apiClient.put(`/submissions/${submission.id}`, { starred: !!next });
      setSubmission({ ...submission, starred: next });
      onEntryUpdated?.(submission, { ...submission, starred: next });
    } catch (err) {
      setError(__('Failed to update status', 'subtleforms'));
    } finally {
      setUpdating(false);
    }
  };

  // Resend notifications (2.3.0).
  const [resend, setResend] = useState({ busy: false, message: '', status: '' });
  const [confirmResend, setConfirmResend] = useState(false);
  const handleResend = async () => {
    setConfirmResend(false);
    setResend({ busy: true, message: '', status: '' });
    try {
      const res = await apiClient.post(`/submissions/${submission.id}/resend`, {});
      setResend({
        busy: false,
        status: 'success',
        message: sprintf(
          /* translators: %d: number of email notifications */
          _n('%d notification queued again.', '%d notifications queued again.', res?.count || 1, 'subtleforms'),
          res?.count || 1
        ),
      });
      loadSubmission();
    } catch (err) {
      setResend({
        busy: false,
        status: 'error',
        message: err?.message || __('The notifications could not be sent.', 'subtleforms'),
      });
    }
  };

  // Notes (2.3.0).
  const [noteText, setNoteText] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);
  const addNote = async () => {
    const text = noteText.trim();
    if (!text) return;
    setNoteBusy(true);
    try {
      const note = await apiClient.post(`/submissions/${submission.id}/notes`, { text });
      const notes = [...(submission.meta?.notes || []), note];
      setSubmission({ ...submission, meta: { ...(submission.meta || {}), notes } });
      setNoteText('');
    } catch (err) {
      setError(__('The note could not be saved.', 'subtleforms'));
    } finally {
      setNoteBusy(false);
    }
  };
  const removeNote = async (noteId) => {
    try {
      await apiClient.delete(`/submissions/${submission.id}/notes/${noteId}`);
      const notes = (submission.meta?.notes || []).filter((n) => n.id !== noteId);
      setSubmission({ ...submission, meta: { ...(submission.meta || {}), notes } });
    } catch (err) {
      setError(__('The note could not be deleted.', 'subtleforms'));
    }
  };

  const [confirmDelete, setConfirmDelete] = useState(false);
  // In the Trash, or with the delete behaviour set to Hard, the entry is
  // deleted for good; otherwise it moves to the Trash, where it can be
  // restored (2.3.1).
  const isTrashed = submission?.status === 'trash';
  const { data: siteSettings } = useSettings();
  const permanent = deletesPermanently(siteSettings?.delete_behavior, isTrashed);
  const handleDelete = async () => {
    setConfirmDelete(false);
    setUpdating(true);
    try {
      await apiClient.delete(`/submissions/${submission.id}${isTrashed ? '?force=1' : ''}`);
      onEntryChanged?.();
      onEntryUpdated?.(
        submission,
        permanent ? null : { ...submission, status: 'trash', trashed_from: submission.status }
      );
      onBack();
    } catch (err) {
      setError(__('Failed to delete submission', 'subtleforms'));
      setUpdating(false);
    }
  };
  // Not spam: the bulk route's restore puts the entry back in the inbox.
  const handleNotSpam = async () => {
    setUpdating(true);
    try {
      await apiClient.post('/submissions/bulk', { ids: [submission.id], action: 'restore' });
      const after = { ...submission, status: 'completed' };
      setSubmission(after);
      onEntryUpdated?.(submission, after);
      dispatch('core/notices')?.createSuccessNotice?.(__('Moved to the inbox.', 'subtleforms'), {
        type: 'snackbar',
      });
    } catch (err) {
      setError(__('The entry could not be moved. Please try again.', 'subtleforms'));
    }
    setUpdating(false);
  };
  const handleRestore = async () => {
    setUpdating(true);
    try {
      const res = await apiClient.post(`/submissions/${submission.id}/restore`, {});
      setSubmission((prev) => ({ ...prev, status: res?.status || 'completed' }));
      onEntryUpdated?.(submission, { ...submission, status: res?.status || 'completed' });
    } catch (err) {
      setError(__('The entry could not be restored. Please try again.', 'subtleforms'));
    }
    setUpdating(false);
  };

  const getFieldLabel = (key) => {
    // The server names fields the same way in every output (FLD2-12).
    const named = displayLabel(submission?.display, key);
    if (named) return named;
    if (!submission?.schema?.fields) return key;

    // Recursively search for field in schema including nested fields
    const findField = (fields) => {
      for (const field of fields) {
        const fieldKey = field?.config?.key || field?.key;
        if (fieldKey === key) {
          // The admin label names the field in entries (2.3.2).
          return adminLabel(field) || key;
        }
        // Check children and fields properties
        const childFields = field?.children || field?.fields;
        if (Array.isArray(childFields)) {
          const found = findField(childFields);
          if (found) return found;
        }
      }
      return null;
    };

    return findField(submission.schema.fields) || key;
  };

  const navigate = (direction) => {
    if (onBrowse) {
      if (direction === 'next') {
        onBrowse.onNext();
      } else {
        onBrowse.onPrev();
      }
      return;
    }
    const targetId = direction === 'next' ? adjacent.next : adjacent.prev;
    if (targetId) {
      routerNavigate(`/submissions/${targetId}${formId ? `?form_id=${formId}` : ''}`);
    }
  };
  const canPrev = onBrowse ? onBrowse.hasPrev : !!adjacent?.prev;
  const canNext = onBrowse ? onBrowse.hasNext : !!adjacent?.next;

  if (loading || error || !submission) {
    if (embedded) {
      return (
        <div className='sf-inbox-entry sf-inbox-entry--state' role='status'>
          <p>
            {loading
              ? __('Loading submission…', 'subtleforms')
              : error || __('Submission not found', 'subtleforms')}
          </p>
          {!loading && (
            <Button variant='secondary' onClick={loadSubmission}>
              {__('Try again', 'subtleforms')}
            </Button>
          )}
          <Button variant='tertiary' onClick={onBack}>
            {__('Close', 'subtleforms')}
          </Button>
        </div>
      );
    }
    return (
      <AdminShell
        title={__('Submission', 'subtleforms')}
        isLoading={loading}
        loadingLabel={__('Loading submission…', 'subtleforms')}
        error={!loading ? error || __('Submission not found', 'subtleforms') : null}
        onRetry={loadSubmission}
        actions={
          <Button variant='secondary' icon={<Icon.ArrowLeft size={16} />} onClick={onBack}>
            {__('All submissions', 'subtleforms')}
          </Button>
        }
      />
    );
  }

  const payload = submission.payload || {};
  const meta = submission.meta || {};
  const isBlank = (value) =>
    value === '' || value === null || value === undefined || (Array.isArray(value) && value.length === 0);
  const blankCount = Object.values(payload).filter(isBlank).length;

  const timeline = buildTimeline( logs );
  const generalLogs = logs.filter(
    ( log ) => ! log.context || typeof log.context !== 'string' || log.context !== 'api'
  );
  const apiLogs = logs.filter(
    ( log ) => typeof log.context === 'string' && log.context === 'api'
  );

  // ─── computed values ─────────────────────────────────────────────────────
  // The structure decides between Standard and Multi-step (2.3.2).
  const formType   = structuralType( submission.schema || {} ) || 'regular';
  const formTypeLabels = {
    regular:        __( 'Standard',       'subtleforms' ),
    conversational: __( 'Conversational', 'subtleforms' ),
    'multi-step':   __( 'Multi-step',     'subtleforms' ),
  };
  const formTypeLabel = formTypeLabels[ formType ] || __( 'Standard', 'subtleforms' );

  const parsedBrowser = submission.user_agent
    ? submission.user_agent.match(
        /(Chrome|Firefox|Safari|Edge|Opera)\/[\d.]+/
      )?.[0] || __( 'Unknown', 'subtleforms' )
    : __( 'N/A', 'subtleforms' );

  const parsedDevice = submission.user_agent
    ? /Mobile|Android|iPhone|iPad/.test( submission.user_agent )
      ? __( 'Mobile', 'subtleforms' )
      : __( 'Desktop', 'subtleforms' )
    : __( 'N/A', 'subtleforms' );

  // Stored timestamps are UTC without a zone suffix.
  const toDate = ( value ) => {
    const raw = String( value || '' );
    return new Date( raw && ! /[zZ]|[+-]\d{2}:?\d{2}$/.test( raw ) ? `${ raw.replace( ' ', 'T' ) }Z` : raw );
  };

  const formatRelDate = ( iso ) => {
    try {
      const diff = Math.max( 0, Math.floor( ( Date.now() - toDate( iso ).getTime() ) / 1000 ) );
      if ( diff < 60 )    return __( 'just now', 'subtleforms' );
      if ( diff < 60 )    return sprintf( __( '%ds ago', 'subtleforms' ), diff );
      if ( diff < 3600 )  return sprintf( __( '%dm ago', 'subtleforms' ), Math.floor( diff / 60 ) );
      if ( diff < 86400 ) return sprintf( __( '%dh ago', 'subtleforms' ), Math.floor( diff / 3600 ) );
      return sprintf( __( '%dd ago', 'subtleforms' ), Math.floor( diff / 86400 ) );
    } catch {
      return '';
    }
  };

  const absDate = formatSiteDateTime( submission.created_at );
  const relDate = formatRelDate( submission.created_at );

  const isUnread = parseInt( submission.is_read, 10 ) === 0;
  const isFlagged = submission.status === 'flagged';
  const isStarred = isOn( submission.starred );
  const notes = Array.isArray( meta.notes ) ? meta.notes : [];

  // Field types, so answers can be shown the way they were typed.
  const fieldTypes = {};
  const repeaterNodes = {};
  const fieldNodes = {};
  ( function collect( list ) {
    ( list || [] ).forEach( ( f ) => {
      if ( ! f || typeof f !== 'object' ) return;
      const k = f.config?.key || f.key;
      if ( k ) {
        fieldTypes[ k ] = f.type;
        fieldNodes[ k ] = f;
      }
      // A Repeater's children are answered inside its groups.
      if ( f.type === 'repeat_container' ) {
        if ( k ) repeaterNodes[ k ] = f;
        return;
      }
      collect( f.children );
      collect( Array.isArray( f.fields ) ? f.fields : null );
      ( f.columns || [] ).forEach( ( c ) => Array.isArray( c ) && collect( c ) );
    } );
  } )( submission.schema?.fields );

  // Who sent it: a name and/or email pulled from the answers.
  const flatValue = ( v ) => {
    if ( v && typeof v === 'object' && ( v.first_name || v.last_name ) ) {
      return [ v.first_name, v.last_name ].filter( Boolean ).join( ' ' );
    }
    return typeof v === 'string' ? v : '';
  };
  const entries = Object.entries( payload );
  const findBy = ( re ) => {
    const hit = entries.find( ( [ k, v ] ) => re.test( k ) && flatValue( v ).trim() );
    return hit ? flatValue( hit[ 1 ] ).trim() : '';
  };
  const senderEmail = findBy( /e-?mail/i );
  const senderName = findBy( /^(full_?)?name$|name_group|your_name|first_name/i );
  const heading =
    senderName ||
    senderEmail ||
    sprintf( __( 'Submission #%d', 'subtleforms' ), submission.id );

  const pipeline = submissionStatus( submission.status );

  const actions = (
    <PanelActions
      onClose={ embedded ? onBack : undefined }
      onPrev={ () => navigate( 'prev' ) }
      onNext={ () => navigate( 'next' ) }
      canPrev={ canPrev }
      canNext={ canNext }
      prevLabel={ __( 'Newer submission', 'subtleforms' ) }
      nextLabel={ __( 'Older submission', 'subtleforms' ) }
      browseLabel={ __( 'Browse submissions', 'subtleforms' ) }
      actionsLabel={ __( 'Submission actions', 'subtleforms' ) }
      actions={ [
        {
          key: 'read',
          label: isUnread ? __( 'Mark read', 'subtleforms' ) : __( 'Mark unread', 'subtleforms' ),
          icon: isUnread ? <Icon.Eye size={ 16 } /> : <Icon.EyeOff size={ 16 } />,
          onClick: handleReadToggle,
          disabled: updating,
        },
        {
          key: 'star',
          label: isStarred ? __( 'Starred', 'subtleforms' ) : __( 'Star', 'subtleforms' ),
          icon: <Icon.Star size={ 16 } fill={ isStarred ? 'currentColor' : 'none' } />,
          pressed: isStarred,
          disabled: updating,
          onClick: handleStarToggle,
        },
        ! isTrashed && {
          key: 'resend',
          label: __( 'Resend notifications', 'subtleforms' ),
          icon: <Icon.Mail size={ 16 } />,
          disabled: updating || resend.busy,
          busy: resend.busy,
          onClick: () => setConfirmResend( true ),
        },
        ! isTrashed && {
          key: 'flag',
          label: isFlagged ? __( 'Flagged', 'subtleforms' ) : __( 'Flag', 'subtleforms' ),
          icon: <Icon.AlertCircle size={ 16 } />,
          pressed: isFlagged,
          disabled: updating,
          onClick: () => handleStatusChange( nextReviewStatus( isFlagged ) ),
        },
        isTrashed && {
          key: 'restore',
          label: __( 'Restore', 'subtleforms' ),
          icon: <Icon.Undo size={ 16 } />,
          variant: 'secondary',
          disabled: updating,
          onClick: handleRestore,
        },
        submission.status === 'spam' && {
          key: 'not-spam',
          label: __( 'Not spam', 'subtleforms' ),
          icon: <Icon.Undo size={ 16 } />,
          variant: 'secondary',
          disabled: updating,
          onClick: handleNotSpam,
        },
      ].filter( Boolean ) }
      onDelete={ () => ( permanent ? setConfirmDelete( true ) : handleDelete() ) }
      deleteLabel={ permanent ? __( 'Delete permanently', 'subtleforms' ) : __( 'Move to Trash', 'subtleforms' ) }
      deleteDisabled={ updating }>
      {/* Buttons from add-ons (submission.actions slot). */}
      <ExtensionSlot name='submission.actions' submission={ submission } />
    </PanelActions>
  );

  // ─── answers ─────────────────────────────────────────────────────────────
  const answerValue = ( key, value ) => {
    if ( isBlank( value ) ) {
      return <span className='sf-answers__empty'>{ __( 'No answer', 'subtleforms' ) }</span>;
    }
    if ( repeaterNodes[ key ] && Array.isArray( value ) ) {
      return <RepeaterTable node={ repeaterNodes[ key ] } groups={ value } submissionId={ submission.id } display={ displayRow( submission.display, key ) } />;
    }
    if ( isSignatureImage( value ) ) {
      return <img className='sf-answers__signature' src={ value } alt={ __( 'Signature', 'subtleforms' ) } />;
    }
    if ( isFileList( value ) ) {
      return <FileLinks files={ value } submissionId={ submission.id } />;
    }
    if ( Array.isArray( value ) && displayItems( submission.display, key ) ) {
      return (
        <span className='sf-answers__chips'>
          { displayItems( submission.display, key ).map( ( text, i ) => (
            <span key={ i } className='sf-pill sf-pill--outline'>{ text }</span>
          ) ) }
        </span>
      );
    }
    // Matrix, name and address answers read as the server formats them
    // ("Mon: AM, PM", FA-10).
    if ( typeof value === 'object' && displayRow( submission.display, key ) ) {
      return <span className='sf-answers__text sf-answers__text--multiline'>{ displayText( submission.display, key, value ) }</span>;
    }
    if ( typeof value === 'object' ) {
      return <div className='sf-answers__object'>{ renderReadableData( value ) }</div>;
    }
    if ( fieldTypes[ key ] === 'rating' ) {
      const stars = ratingStars( fieldNodes[ key ], value );
      if ( stars ) return stars;
    }
    if ( /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test( String( value ) ) ) {
      return <a href={ `mailto:${ value }` }>{ String( value ) }</a>;
    }
    if ( /^https?:\/\//.test( String( value ) ) ) {
      return (
        <a href={ String( value ) } target='_blank' rel='noopener noreferrer'>
          { String( value ) }
        </a>
      );
    }
    if ( fieldTypes[ key ] === 'rich_text' ) {
      // Stored through a small tag allow-list on the server.
      return <span className='sf-answers__text sf-answers__text--rich' dangerouslySetInnerHTML={ { __html: String( value ) } } />;
    }
    return <span className={ `sf-answers__text${ fieldTypes[ key ] === 'textarea' ? ' sf-answers__text--multiline' : '' }` }>{ displayText( submission.display, key, value ) }</span>;
  };

  const answerRow = ( key ) => {
    const value = payload[ key ];
    return {
      key,
      label: getFieldLabel( key ),
      keyText: showTechnical ? key : '',
      empty: isBlank( value ),
      value: answerValue( key, value ),
      // Add-ons draw more under the answer (slot entry.answer.after).
      after: getSlotItems( 'entry.answer.after' ).map( ( item ) => {
        const Item = item.component;
        return (
          <Item
            key={ item.id }
            fieldKey={ key }
            value={ value }
            field={ fieldNodes[ key ] || null }
            fieldType={ fieldTypes[ key ] || '' }
            submission={ submission }
          />
        );
      } ),
    };
  };

  const keys = Object.keys( payload );
  const layout = layoutAnswers( submission.schema, keys );
  const rowsOf = ( list ) => list.filter( ( key ) => showEmpty || ! isBlank( payload[ key ] ) ).map( answerRow );
  const withRows = ( list, skip ) =>
    list.map( ( g ) => ( { key: g.key, title: g.title, rows: rowsOf( g.keys.filter( ( k ) => k !== skip ) ) } ) );
  // Answers the schema does not name. They need a heading only beside others.
  const otherGroup = ( list, titled ) => ( {
    key: 'other',
    title: titled ? __( 'Other answers', 'subtleforms' ) : '',
    rows: rowsOf( list ),
  } );
  const hasKnown = layout.unknown.length < keys.length;

  const renderAnswers = () => {
    if ( formType === 'multi-step' && layout.steps.length ) {
      return (
        <StepAnswers
          before={ withRows( layout.before ) }
          steps={ layout.steps.map( ( step, index ) => ( {
            key: step.key,
            title: step.title || sprintf( /* translators: %d: step number */ __( 'Step %d', 'subtleforms' ), index + 1 ),
            rows: rowsOf( step.groups.flatMap( ( g ) => g.keys ) ),
          } ) ) }
          after={ [ ...withRows( layout.groups ), otherGroup( layout.unknown, true ) ] }
        />
      );
    }
    const known = [ ...layout.before, ...layout.steps.flatMap( ( step ) => step.groups ), ...layout.groups ];
    if ( formType === 'conversational' ) {
      return (
        <QuestionAnswers
          answered={ keys.length - blankCount }
          groups={ [ ...withRows( known ), otherGroup( layout.unknown, hasKnown ) ] }
        />
      );
    }
    // The longest long answer leads, quoted with its question.
    const quoteKey = keys
      .filter( ( k ) => fieldTypes[ k ] === 'textarea' && typeof payload[ k ] === 'string' && payload[ k ].trim() )
      .sort( ( x, y ) => payload[ y ].length - payload[ x ].length )[ 0 ];
    const groups = layout.headings
      ? withRows( known, quoteKey )
      : [ { key: 'all', title: '', rows: rowsOf( keys.filter( ( k ) => k !== quoteKey && ! layout.unknown.includes( k ) ) ) } ];
    return (
      <AnswerList
        quote={ quoteKey ? answerRow( quoteKey ) : null }
        groups={ [ ...groups, otherGroup( layout.unknown.filter( ( k ) => k !== quoteKey ), hasKnown ) ] }
      />
    );
  };

  // ─── render ──────────────────────────────────────────────────────────────
  const dialogs = (
    <>
      { confirmResend && (
        <ConfirmDialog
          onConfirm={ handleResend }
          onCancel={ () => setConfirmResend( false ) }
          confirmButtonText={ __( 'Resend', 'subtleforms' ) }>
          { __( 'Send this entry’s email notifications again, with the answers as they were saved? Passwords are never included.', 'subtleforms' ) }
        </ConfirmDialog>
      ) }

      { resend.message && (
        <Notice
          status={ resend.status === 'error' ? 'error' : 'success' }
          onRemove={ () => setResend( { busy: false, message: '', status: '' } ) }
          className='sf-detail__notice'>
          { resend.message }
        </Notice>
      ) }

      { confirmDelete && (
        <ConfirmDialog
          onConfirm={ handleDelete }
          onCancel={ () => setConfirmDelete( false ) }
          confirmButtonText={ __( 'Delete permanently', 'subtleforms' ) }>
          { __( 'Delete this entry permanently? Its uploaded files are deleted too. This cannot be undone.', 'subtleforms' ) }
        </ConfirmDialog>
      ) }
    </>
  );

  const content = (
    <div className='sf-detail'>
      <div className='sf-detail__main'>

        {/* ── Activity, while the log is open ── */}
        { logOpen && (
          <section className='sf-panel' id='sf-entry-activity' aria-labelledby='sf-entry-activity-title'>
            <header className='sf-panel__header'>
              <div>
                <h2 className='sf-panel__title' id='sf-entry-activity-title' tabIndex={ -1 } ref={ logHeadingRef }>
                  { __( 'Activity', 'subtleforms' ) }
                </h2>
                <p className='sf-detail__subtitle'>{ __( 'Everything the plugin did after this entry was sent.', 'subtleforms' ) }</p>
              </div>
            </header>
            <TabPanel
              className='sf-detail__tabs'
              tabs={ [
                { name: 'pipeline', title: sprintf( __( 'Actions (%d)', 'subtleforms' ), timeline.length ) },
                { name: 'general', title: sprintf( __( 'Log (%d)', 'subtleforms' ), generalLogs.length ) },
                { name: 'api', title: sprintf( __( 'API calls (%d)', 'subtleforms' ), apiLogs.length ) },
              ] }>
              { ( tab ) => {
                if ( tab.name === 'pipeline' ) {
                  return timeline.length > 0 ? (
                    <div className='sf-pipeline-timeline'>
                      { timeline.map( ( step ) => (
                        <PipelineStepCard key={ step.stepId } step={ step } />
                      ) ) }
                    </div>
                  ) : (
                    <p className='sf-logs-empty'>{ __( 'No actions ran for this entry.', 'subtleforms' ) }</p>
                  );
                }
                const displayLogs = tab.name === 'general' ? generalLogs : apiLogs;
                return displayLogs.length > 0 ? (
                  <div className='sf-log-table-wrap'>
                    <table className='sf-log-table'>
                      <thead>
                        <tr>
                          <th>{ __( 'Time', 'subtleforms' ) }</th>
                          <th>{ __( 'Level', 'subtleforms' ) }</th>
                          <th>{ __( 'Message', 'subtleforms' ) }</th>
                        </tr>
                      </thead>
                      <tbody>
                        { displayLogs.map( ( log, idx ) => (
                          <tr key={ idx }>
                            <td className='sf-log-table__time' title={ siteDateTitle( log.created_at ) }>{ formatSiteDateTime( log.created_at ) }</td>
                            <td>
                              <span className={ `sf-log-level sf-log-level--${ log.level }` }>{ log.level }</span>
                            </td>
                            <td className='sf-log-table__message'>{ log.message }</td>
                          </tr>
                        ) ) }
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className='sf-logs-empty'>{ __( 'Nothing logged.', 'subtleforms' ) }</p>
                );
              } }
            </TabPanel>
          </section>
        ) }

        {/* ── Answers ── */}
        <section className='sf-panel'>
          <div className='sf-panel__body'>
            { formType !== 'conversational' && <h2 className='sf-sr-only'>{ __( 'Answers', 'subtleforms' ) }</h2> }
            { keys.length > 0 ? (
              renderAnswers()
            ) : (
              <div className='sf-empty'>
                <span className='sf-empty__icon'><Icon.FileText size={ 20 } /></span>
                <p className='sf-empty__title'>{ __( 'No answers recorded', 'subtleforms' ) }</p>
                <p className='sf-empty__text'>
                  { __( 'The entry was saved without field data. The activity log usually explains why.', 'subtleforms' ) }
                </p>
              </div>
            ) }
            { blankCount > 0 && (
              <p className='sf-detail__blank'>
                { sprintf(
                  /* translators: %d: number of blank answers */
                  _n( '%d question was left blank.', '%d questions were left blank.', blankCount, 'subtleforms' ),
                  blankCount
                ) }{ ' ' }
                <button type='button' className='sf-entry-link' aria-expanded={ showEmpty } onClick={ () => setShowEmpty( ! showEmpty ) }>
                  { showEmpty ? __( 'Hide them', 'subtleforms' ) : __( 'Show them', 'subtleforms' ) }
                </button>
              </p>
            ) }
          </div>

          { showTechnical && (
            <details className='sf-detail__raw'>
              <summary>{ __( 'Raw payload and meta (JSON)', 'subtleforms' ) }</summary>
              <pre>{ JSON.stringify( { payload: submission.payload, meta }, null, 2 ) }</pre>
            </details>
          ) }
        </section>

        <section className='sf-panel sf-notes-panel' aria-labelledby='sf-notes-title'>
          <header className='sf-panel__header'>
            <h2 className='sf-panel__title' id='sf-notes-title'>
              { __( 'Notes', 'subtleforms' ) }
              { notes.length > 0 && <span className='sf-panel__count'>{ notes.length }</span> }
            </h2>
          </header>
          <div className='sf-panel__body'>
            { notes.length > 0 ? (
              <ul className='sf-notes'>
                { notes.map( ( note ) => (
                  <li key={ note.id } className='sf-notes__item'>
                    <div className='sf-notes__meta'>
                      <strong>{ note.author_name || __( 'Unknown user', 'subtleforms' ) }</strong>
                      <span title={ siteDateTitle( note.created_at ) }>{ formatSiteDateTime( note.created_at ) }</span>
                      <Button
                        size='small'
                        isDestructive
                        variant='tertiary'
                        icon={ <Icon.Trash size={ 14 } /> }
                        label={ __( 'Delete note', 'subtleforms' ) }
                        onClick={ () => removeNote( note.id ) }
                      />
                    </div>
                    <p className='sf-notes__text'>{ note.text }</p>
                  </li>
                ) ) }
              </ul>
            ) : (
              <p className='sf-notes__empty'>{ __( 'Private notes for your team. Visitors never see them.', 'subtleforms' ) }</p>
            ) }
            <TextareaControl
              __nextHasNoMarginBottom
              label={ __( 'Add a note', 'subtleforms' ) }
              value={ noteText }
              rows={ 3 }
              onChange={ setNoteText }
            />
            <Button
              variant='secondary'
              size='compact'
              className='sf-notes__add'
              isBusy={ noteBusy }
              disabled={ noteBusy || ! noteText.trim() }
              onClick={ addNote }>
              { __( 'Add note', 'subtleforms' ) }
            </Button>
          </div>
        </section>

        {/* An add-on's integration log for this entry, when it provides one (2.3.0). */}
        { window.SubtleFormsPro?.EntryIntegrations && ( () => {
          const EntryIntegrations = window.SubtleFormsPro.EntryIntegrations;
          return <EntryIntegrations submissionId={ submission.id } />;
        } )() }
      </div>

      {/* ── Sidebar ── */}
      <aside className='sf-detail__side'>
        <ActivitySummary
          steps={ timeline.map( summaryLine ) }
          status={ pipeline }
          open={ logOpen }
          onToggle={ toggleLog }
          buttonRef={ logButtonRef }
          logId='sf-entry-activity'
        />

        {/* Panels from add-ons (submission.panels slot). */}
        <ExtensionSlot name='submission.panels' submission={ submission } meta={ meta } />

        <section className='sf-panel'>
          <header className='sf-panel__header'>
            <h2 className='sf-panel__title'>{ __( 'Details', 'subtleforms' ) }</h2>
            { isUnread && <span className='sf-pill sf-pill--brand'>{ __( 'Unread', 'subtleforms' ) }</span> }
          </header>
          <div className='sf-panel__body'>
            <dl className='sf-kv'>
              {/* The full page names these in its header. */}
              { embedded && (
                <>
                  <dt>{ __( 'Entry', 'subtleforms' ) }</dt>
                  <dd><code>#{ submission.id }</code></dd>
                  <dt>{ __( 'Received', 'subtleforms' ) }</dt>
                  <dd title={ siteDateTitle( submission.created_at ) }>{ absDate }</dd>
                </>
              ) }
              <dt>{ __( 'Submitted by', 'subtleforms' ) }</dt>
              <dd>
                { meta.user_id
                  ? sprintf( __( 'User #%d', 'subtleforms' ), meta.user_id )
                  : __( 'Guest', 'subtleforms' ) }
              </dd>
              { embedded && (
                <>
                  <dt>{ __( 'Form', 'subtleforms' ) }</dt>
                  <dd>
                    <a
                      href={ `admin.php?page=subtleforms-new-form&form_id=${ submission.form_id }` }
                      onClick={ ( e ) => {
                        e.preventDefault();
                        routerNavigate( `/forms/${ submission.form_id }` );
                      } }>
                      { submission.form_title || sprintf( __( 'Form #%d', 'subtleforms' ), submission.form_id ) }
                    </a>
                  </dd>
                </>
              ) }
              <dt>{ __( 'Form type', 'subtleforms' ) }</dt>
              <dd>{ formTypeLabel }</dd>
              <dt>{ __( 'IP address', 'subtleforms' ) }</dt>
              <dd><code>{ submission.ip_address || __( 'Not stored', 'subtleforms' ) }</code></dd>
              <dt>{ __( 'Browser', 'subtleforms' ) }</dt>
              <dd>{ parsedBrowser }</dd>
              <dt>{ __( 'Device', 'subtleforms' ) }</dt>
              <dd>{ parsedDevice }</dd>
              { meta.locale && (
                <>
                  <dt>{ __( 'Language', 'subtleforms' ) }</dt>
                  <dd><code>{ meta.locale }</code></dd>
                </>
              ) }
              { meta.source_url && (
                <>
                  <dt>{ __( 'Page', 'subtleforms' ) }</dt>
                  <dd>
                    <a href={ meta.source_url } target='_blank' rel='noopener noreferrer'>
                      { meta.source_url.replace( /^https?:\/\//, '' ) }
                    </a>
                  </dd>
                </>
              ) }
            </dl>
            {/* The reading pane has no More menu, so the switch is here. */}
            { embedded && (
              <div className='sf-detail__keys'>
                <ToggleControl
                  __nextHasNoMarginBottom
                  label={ __( 'Show field keys', 'subtleforms' ) }
                  checked={ showTechnical }
                  onChange={ setShowTechnical }
                />
              </div>
            ) }
          </div>
        </section>
      </aside>
    </div>
  );

  if (embedded) {
    return (
      <EntryShell
        title={ heading }
        meta={ sprintf(
          /* translators: 1: absolute date, 2: relative time */
          __( 'Received %1$s · %2$s', 'subtleforms' ),
          absDate,
          relDate
        ) }
        actions={ actions }>
        { dialogs }
        { content }
      </EntryShell>
    );
  }

  const formTitle = submission.form_title || sprintf( __( 'Form #%d', 'subtleforms' ), submission.form_id );
  // Reply needs an address: an email answer that looks like one.
  const replyHit = entries.find(
    ( [ k, v ] ) =>
      ( fieldTypes[ k ] === 'email' || /e-?mail/i.test( k ) ) &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test( flatValue( v ).trim() )
  );
  const replyEmail = replyHit ? flatValue( replyHit[ 1 ] ).trim() : '';
  const phoneHit = entries.find(
    ( [ k, v ] ) =>
      ( fieldTypes[ k ] === 'phone' || /^(phone|tel|mobile)/i.test( k ) ) &&
      /^\+?[\d\s().-]{5,}$/.test( flatValue( v ).trim() )
  );
  const phone = phoneHit ? flatValue( phoneHit[ 1 ] ).trim() : '';
  const starLabel = isStarred ? __( 'Starred', 'subtleforms' ) : __( 'Star', 'subtleforms' );

  const headerActions = (
    <>
      { replyEmail && (
        <Button
          variant='primary'
          className='sf-entry-header__primary'
          icon={ <Icon.Undo size={ 16 } /> }
          href={ `mailto:${ encodeURIComponent( replyEmail ).replace( '%40', '@' ) }?subject=${ encodeURIComponent(
            sprintf( /* translators: %s: form title */ __( 'Re: %s', 'subtleforms' ), formTitle )
          ) }` }>
          { __( 'Reply', 'subtleforms' ) }
        </Button>
      ) }
      <IconAction
        label={ starLabel }
        icon={ <Icon.Star size={ 18 } fill={ isStarred ? 'currentColor' : 'none' } /> }
        pressed={ isStarred }
        disabled={ updating }
        onClick={ handleStarToggle }
      />
      {/* Buttons from add-ons (submission.actions slot). */}
      <ExtensionSlot name='submission.actions' submission={ submission } />
      { isTrashed && (
        <Button variant='secondary' icon={ <Icon.Undo size={ 16 } /> } disabled={ updating } onClick={ handleRestore }>
          { __( 'Restore', 'subtleforms' ) }
        </Button>
      ) }
      { submission.status === 'spam' && (
        <Button variant='secondary' icon={ <Icon.Undo size={ 16 } /> } disabled={ updating } onClick={ handleNotSpam }>
          { __( 'Not spam', 'subtleforms' ) }
        </Button>
      ) }
      <DropdownMenu
        icon={ <Icon.Ellipsis size={ 18 } /> }
        label={ __( 'More actions', 'subtleforms' ) }
        popoverProps={ { placement: 'bottom-end' } }>
        { ( { onClose } ) => {
          const run = ( action ) => () => {
            onClose();
            action();
          };
          return (
            <>
              <MenuGroup>
                <MenuItem disabled={ updating } onClick={ run( handleReadToggle ) }>
                  { isUnread ? __( 'Mark read', 'subtleforms' ) : __( 'Mark unread', 'subtleforms' ) }
                </MenuItem>
                { ! isTrashed && (
                  <MenuItem disabled={ updating || resend.busy } onClick={ run( () => setConfirmResend( true ) ) }>
                    { __( 'Resend notifications', 'subtleforms' ) }
                  </MenuItem>
                ) }
                { ! isTrashed && (
                  <MenuItem disabled={ updating } onClick={ run( () => handleStatusChange( nextReviewStatus( isFlagged ) ) ) }>
                    { isFlagged ? __( 'Remove flag', 'subtleforms' ) : __( 'Flag', 'subtleforms' ) }
                  </MenuItem>
                ) }
                <MenuItem role='menuitemcheckbox' isSelected={ showTechnical } onClick={ run( () => setShowTechnical( ! showTechnical ) ) }>
                  { __( 'Show field keys', 'subtleforms' ) }
                </MenuItem>
              </MenuGroup>
              <MenuGroup>
                <MenuItem
                  isDestructive
                  disabled={ updating }
                  onClick={ run( () => ( permanent ? setConfirmDelete( true ) : handleDelete() ) ) }>
                  { permanent ? __( 'Delete permanently', 'subtleforms' ) : __( 'Move to Trash', 'subtleforms' ) }
                </MenuItem>
              </MenuGroup>
            </>
          );
        } }
      </DropdownMenu>
    </>
  );

  return (
    <AdminShell>
      <div className='sf-entry-page'>
        <div className='sf-entry-page__top'>
          <button type='button' className='sf-breadcrumb' onClick={ onBack }>
            <Icon.ChevronLeft size={ 16 } aria-hidden='true' />
            { __( 'All submissions', 'subtleforms' ) }
          </button>
          <div className='sf-entry-page__browse' role='group' aria-label={ __( 'Browse submissions', 'subtleforms' ) }>
            <Button
              variant='secondary'
              icon={ <Icon.ChevronLeft size={ 18 } /> }
              label={ __( 'Newer submission', 'subtleforms' ) }
              showTooltip
              disabled={ ! canPrev }
              accessibleWhenDisabled
              onClick={ () => navigate( 'prev' ) }
            />
            <Button
              variant='secondary'
              icon={ <Icon.ChevronRight size={ 18 } /> }
              label={ __( 'Older submission', 'subtleforms' ) }
              showTooltip
              disabled={ ! canNext }
              accessibleWhenDisabled
              onClick={ () => navigate( 'next' ) }
            />
          </div>
        </div>
        <div className='sf-entry-page__area'>
          <EntryHeader
            title={ heading }
            avatarName={ senderName || senderEmail }
            email={ replyEmail }
            phone={ phone }
            actionsLabel={ __( 'Submission actions', 'subtleforms' ) }
            meta={
              <>
                <a
                  href={ `admin.php?page=subtleforms-new-form&form_id=${ submission.form_id }` }
                  onClick={ ( e ) => {
                    e.preventDefault();
                    routerNavigate( `/forms/${ submission.form_id }` );
                  } }>
                  { formTitle }
                </a>
                <span aria-hidden='true'> · </span>#{ submission.id }
                <span aria-hidden='true'> · </span>
                <time title={ siteDateTitle( submission.created_at ) }>{ absDate }</time>
              </>
            }>
            { headerActions }
          </EntryHeader>
          { dialogs }
          { content }
        </div>
      </div>
    </AdminShell>
  );
}
