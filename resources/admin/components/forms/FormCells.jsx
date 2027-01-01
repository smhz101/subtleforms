import { useState, useEffect, useRef } from '@wordpress/element';
import { Dropdown, MenuGroup, MenuItem, NavigableMenu } from '@wordpress/components';
import { __, _n, sprintf } from '@wordpress/i18n';
import clsx from 'clsx';
import Icon from '../../ui/Icon';
import IconAction from '../IconAction';
import { formatRelativeDate, formatDate, isNewForm } from '../../utils/formatDate';
import {
  getFormTypeBadge,
  getFormStatus,
  getFormStatusBadge,
  hasUnpublishedChanges,
  FORM_STATUS_PUBLISHED,
  FORM_STATUS_DRAFT,
  FORM_STATUS_ARCHIVED,
  FORM_STATUS_TRASH,
} from '../../utils/formMeta';

/** Address of a form in the builder. */
export const formEditUrl = (id) => `admin.php?page=subtleforms-new-form&form_id=${id}`;

/** Address of the submissions of one form. */
export const formEntriesUrl = (id) => `admin.php?page=subtleforms-submissions&form_id=${id}`;

/** The choices of the status menu, in order. */
export const statusChoices = () => [
  { value: FORM_STATUS_PUBLISHED, label: __('Published', 'subtleforms'), info: __('People can fill it in.', 'subtleforms') },
  { value: FORM_STATUS_DRAFT, label: __('Draft', 'subtleforms'), info: __('Hidden on your site.', 'subtleforms') },
  { value: FORM_STATUS_ARCHIVED, label: __('Archived', 'subtleforms'), info: __('Put away. Entries are kept.', 'subtleforms') },
];

/** The type of a form as a small picture; grey when the form is not live. */
export function FormTile({ form }) {
  const TypeIcon = getFormTypeBadge(form).icon;
  const live = getFormStatus(form) === FORM_STATUS_PUBLISHED;
  return (
    <span className={clsx('sf-form-tile', live && 'is-live')} aria-hidden='true'>
      <TypeIcon size={18} />
    </span>
  );
}

/** The name: a link to the builder, or plain text in the Trash. */
export function FormTitle({ form }) {
  const title = form.title || __('(no title)', 'subtleforms');
  return (
    <span className='sf-form-name'>
      {getFormStatus(form) === FORM_STATUS_TRASH ? (
        <span className='sf-form-name__title'>{title}</span>
      ) : (
        <a className='sf-form-name__title' href={formEditUrl(form.id)} onClick={(event) => event.stopPropagation()}>
          {title}
        </a>
      )}
      {isNewForm(form) && <span className='sf-form-name__new-badge'>{__('New', 'subtleforms')}</span>}
    </span>
  );
}

/** Tile, name and type: the first column. */
export function FormIdentity({ form }) {
  return (
    <div className='sf-form-identity'>
      <FormTile form={form} />
      <span className='sf-form-identity__text'>
        <FormTitle form={form} />
        <span className='sf-form-type-badge'>{getFormTypeBadge(form).label}</span>
      </span>
    </div>
  );
}

function statusText(form) {
  const status = getFormStatus(form);
  if (status === FORM_STATUS_TRASH) {
    return __('In Trash', 'subtleforms');
  }
  if (status === FORM_STATUS_PUBLISHED && hasUnpublishedChanges(form)) {
    return __('Changes not live', 'subtleforms');
  }
  return getFormStatusBadge(form).label;
}

/**
 * The status of a form. With `onChange` it is a button that opens the choices.
 *
 * @param {Object}   props
 * @param {Object}   props.form       Form.
 * @param {Function} [props.onChange] Called with the chosen status.
 */
export function FormStatus({ form, onChange }) {
  const classes = clsx('sf-status-badge', getFormStatusBadge(form).classes);
  const text = statusText(form);
  if (!onChange) {
    return <span className={classes}>{text}</span>;
  }
  const current = getFormStatus(form);
  return (
    // The wrapper only stops the row's own click; the button inside is the control.
    <span className='sf-form-status' onClick={(event) => event.stopPropagation()}>
      <Dropdown
        popoverProps={{ placement: 'bottom-start', className: 'sf-form-status__popover' }}
        renderToggle={({ isOpen, onToggle }) => (
          <button
            type='button'
            className={clsx(classes, 'sf-form-status__toggle')}
            aria-haspopup='menu'
            aria-expanded={isOpen}
            aria-label={sprintf(
              /* translators: 1: status of the form, 2: name of the form */
              __('%1$s. Change the status of %2$s', 'subtleforms'),
              text,
              form.title
            )}
            onClick={onToggle}
            onKeyDown={(event) => {
              if (!isOpen && event.key === 'ArrowDown') {
                event.preventDefault();
                onToggle();
              }
            }}>
            {text}
            <Icon.ChevronDown size={12} />
          </button>
        )}
        renderContent={({ onClose }) => (
          <NavigableMenu role='menu' orientation='vertical' aria-label={__('Status', 'subtleforms')}>
            <MenuGroup>
              {statusChoices().map(({ value, label, info }) => (
                <MenuItem
                  key={value}
                  role='menuitemradio'
                  isSelected={value === current}
                  icon={value === current ? <Icon.Check size={16} /> : null}
                  info={info}
                  onClick={() => {
                    onClose();
                    if (value !== current) {
                      onChange(value);
                    }
                  }}>
                  {label}
                </MenuItem>
              ))}
            </MenuGroup>
          </NavigableMenu>
        )}
      />
    </span>
  );
}

/** How many entries, and how many of them are new. Opens them. */
export function FormEntries({ form, withWord = false }) {
  const total = Number(form.submission_count) || 0;
  const unread = Number(form.unread_count) || 0;
  const number = total.toLocaleString();
  return (
    <a
      className={clsx('sf-entries-display', total === 0 && 'is-empty')}
      href={formEntriesUrl(form.id)}
      onClick={(event) => event.stopPropagation()}
      aria-label={sprintf(
        /* translators: 1: total entries, 2: unread entries, 3: form name */
        __('%1$s entries, %2$s new: %3$s', 'subtleforms'),
        number,
        unread.toLocaleString(),
        form.title
      )}>
      <span className='sf-entries-display__total'>
        {withWord
          ? sprintf(
              /* translators: %s: number of entries */
              _n('%s entry', '%s entries', total, 'subtleforms'),
              number
            )
          : number}
      </span>
      {unread > 0 && (
        <span className='sf-entries-display__new'>
          {sprintf(
            /* translators: %s: number of unread entries */
            __('%s new', 'subtleforms'),
            unread.toLocaleString()
          )}
        </span>
      )}
    </a>
  );
}

/** When the form last changed. */
export function FormUpdated({ date }) {
  return (
    <time className='sf-form-date' title={formatDate(date)}>
      {formatRelativeDate(date)}
    </time>
  );
}

/** Copies the shortcode; the icon is a tick for a moment afterwards. */
export function CopyShortcode({ form, onCopy }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <IconAction
      className={clsx('sf-form-copy', copied && 'is-copied')}
      label={sprintf(
        /* translators: %s: form name */
        __('Copy the shortcode of %s', 'subtleforms'),
        form.title
      )}
      icon={copied ? <Icon.Check size={16} /> : <Icon.Copy size={16} />}
      onClick={async () => {
        if (await onCopy(form)) {
          setCopied(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setCopied(false), 2000);
        }
      }}
    />
  );
}
