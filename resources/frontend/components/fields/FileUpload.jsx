/**
 * File and Image Upload fields (2.1).
 *
 * Each picked file is uploaded straight away to POST /uploads, which checks
 * its type and size against the field and stores it privately. The answer
 * holds the returned records ({ id, name, size, type }); on submit the server
 * swaps the IDs for the stored files.
 *
 * A field takes one file. Several files per field is an add-on feature (the
 * `multi_file_uploads` extension point): an add-on registers a field override
 * for fields that ask for it. Without one, a field saved with "allow multiple
 * files" still works and takes a single file, matching the server.
 */
import { useContext, useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { FormContext } from './contexts';

export { FormContext };

const DEFAULT_EXT = {
  image_upload: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
  file_upload: ['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'zip'],
};
const BLOCKED = ['php', 'phtml', 'phar', 'html', 'htm', 'svg', 'js', 'exe', 'sh', 'bat'];

export function allowedExtensions(type, config) {
  let list = config.allowedExtensions;
  if (typeof list === 'string') list = list.split(',');
  list = Array.isArray(list)
    ? list.map((e) => String(e).trim().replace(/^\./, '').toLowerCase()).filter(Boolean)
    : [];
  if (!list.length) list = DEFAULT_EXT[type] || DEFAULT_EXT.file_upload;
  if (type === 'image_upload') list = list.filter((e) => DEFAULT_EXT.image_upload.includes(e));
  return list.filter((e) => !BLOCKED.includes(e));
}

function maxBytes(config) {
  const set = Number(config.maxSize) || 0;
  // The server limit is sent with the page scripts. Empty means that limit.
  const server = Number(window.subtleformsFrontend?.maxUploadSize) || 0;
  if (set > 0) return server > 0 ? Math.min(set, server) : set;
  return server > 0 ? server : 10 * 1024 * 1024;
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024) return `${Number((n / (1024 * 1024)).toFixed(1))} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

const asList = (value) =>
  Array.isArray(value) ? value.filter((v) => v && typeof v === 'object' && v.id) : [];

function uploadFile({ file, formId, fieldKey, onProgress }) {
  const xhr = new window.XMLHttpRequest();
  const promise = sendFile({ xhr, file, formId, fieldKey, onProgress });
  return { promise, abort: () => xhr.abort() };
}

function sendFile({ xhr, file, formId, fieldKey, onProgress }) {
  const restUrl = (window.subtleformsFrontend?.restUrl || '/wp-json/subtleforms/v1').replace(/\/$/, '');
  return new Promise((resolve, reject) => {
    const data = new window.FormData();
    data.append('file', file);
    data.append('form_id', String(formId));
    data.append('field', fieldKey);

    xhr.open('POST', `${restUrl}/uploads`);
    xhr.withCredentials = true;
    const nonce = window.subtleformsFrontend?.nonce;
    if (nonce) xhr.setRequestHeader('X-WP-Nonce', nonce);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let json = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch (e) {
        json = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && json?.data?.id) {
        resolve(json.data);
      } else {
        reject(new Error(json?.error?.message || json?.message || __('The file could not be uploaded.', 'subtleforms')));
      }
    };
    xhr.onabort = () => reject(Object.assign(new Error('aborted'), { aborted: true }));
    xhr.onerror = () => reject(new Error(__('The file could not be uploaded. Check your connection.', 'subtleforms')));
    xhr.send(data);
  });
}

const KINDS = {
  spreadsheet: ['xls', 'xlsx', 'csv', 'ods'],
  archive: ['zip', 'rar', '7z', 'gz', 'tar'],
  audio: ['mp3', 'wav', 'ogg', 'm4a', 'flac'],
  video: ['mp4', 'mov', 'webm', 'avi', 'mkv'],
  document: ['pdf', 'doc', 'docx', 'txt', 'rtf', 'odt', 'ppt', 'pptx'],
};
const ICON_PATHS = {
  document: 'M7 3h7l5 5v13H7zM9 12h8M9 16h8',
  spreadsheet: 'M5 4h14v16H5zM5 10h14M5 15h14M11 4v16',
  archive: 'M6 3h12v18H6zM12 3v10M10 8h4M10 11h4',
  audio: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
  video: 'M4 6h11v12H4zM15 10l5-3v10l-5-3',
  generic: 'M7 3h7l5 5v13H7zM14 3v5h5',
};

export function fileKind(name) {
  const ext = (String(name).split('.').pop() || '').toLowerCase();
  return Object.keys(KINDS).find((k) => KINDS[k].includes(ext)) || 'generic';
}

const isImage = (file) => /^image\//.test(file?.type || '');

function FileIcon({ name }) {
  return (
    <span className='subtleforms-upload__icon' aria-hidden='true'>
      <svg viewBox='0 0 24 24' width='24' height='24' fill='none' stroke='currentColor' strokeWidth='1.5' strokeLinejoin='round' strokeLinecap='round'>
        <path d={ICON_PATHS[fileKind(name)]} />
      </svg>
    </span>
  );
}

function Thumb({ name, thumb }) {
  if (thumb) {
    return <img className='subtleforms-upload__thumb' src={thumb} alt='' width='48' height='48' />;
  }
  return <FileIcon name={name} />;
}

export default function FileUpload({ field, config, value, onChange, inputId, error, required, multiple = false }) {
  const { formId, preview, uploads } = useContext(FormContext);
  const [pending, setPending] = useState([]);
  const [refused, setRefused] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [zoneRefused, setZoneRefused] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const inputRef = useRef(null);
  const thumbs = useRef({}); // object URLs: row id or record id -> url
  const aborts = useRef({}); // pending temp id -> abort()
  const latest = useRef([]);
  const refusedTimer = useRef(null);

  const type = field.type;
  const fieldKey = config.key || field.key;
  const exts = allowedExtensions(type, config);
  const max = maxBytes(config);
  const files = asList(value);
  latest.current = files;

  const accept = exts.map((e) => `.${e}`).join(',');
  const announce = (text) => setAnnouncement(text);

  const dropThumb = (id) => {
    if (thumbs.current[id]) {
      window.URL.revokeObjectURL(thumbs.current[id]);
      delete thumbs.current[id];
    }
  };

  useEffect(
    () => () => {
      clearTimeout(refusedTimer.current);
      Object.values(aborts.current).forEach((abort) => abort());
      Object.keys(thumbs.current).forEach(dropThumb);
    },
    []
  );

  // Tell the form while a file is on its way, so submit can wait.
  const uploading = pending.some((p) => p.status === 'uploading');
  useEffect(() => {
    if (!uploads) return undefined;
    if (uploading) uploads.add(inputId);
    else uploads.delete(inputId);
    return () => uploads.delete(inputId);
  }, [uploading, uploads, inputId]);

  // Keeps the newest list in a ref too, so several files in one drop all land.
  const commit = (record) => {
    latest.current = multiple ? [...latest.current, record] : [record];
    onChange(latest.current);
  };

  const start = (file, temp) => {
    setPending((p) =>
      p.some((x) => x.temp === temp)
        ? p.map((x) => (x.temp === temp ? { ...x, status: 'uploading', progress: 0 } : x))
        : [...p, { temp, name: file.name, size: file.size, file, status: 'uploading', progress: 0 }]
    );
    const job = uploadFile({
      file,
      formId,
      fieldKey,
      onProgress: (progress) => setPending((p) => p.map((x) => (x.temp === temp ? { ...x, progress } : x))),
    });
    aborts.current[temp] = job.abort;
    job.promise
      .then((record) => {
        if (thumbs.current[temp]) {
          thumbs.current[record.id] = thumbs.current[temp];
          delete thumbs.current[temp];
        }
        setPending((p) => p.filter((x) => x.temp !== temp));
        commit(record);
        announce(sprintf(/* translators: %s: file name */ __('%s uploaded.', 'subtleforms'), file.name));
      })
      .catch((err) => {
        if (err.aborted) return;
        setPending((p) => p.map((x) => (x.temp === temp ? { ...x, status: 'failed' } : x)));
        announce(sprintf(/* translators: %s: file name */ __('%s could not be uploaded.', 'subtleforms'), file.name));
      })
      .finally(() => {
        delete aborts.current[temp];
      });
  };

  const addFiles = (list) => {
    const picked = Array.from(list || []);
    if (!picked.length) return;

    const notes = [];
    const refuse = (name, reason) => {
      notes.push({ id: `${Date.now()}-${notes.length}-${Math.random().toString(36).slice(2, 6)}`, name, reason });
    };

    const batch = multiple ? picked : picked.slice(0, 1);
    let accepted = 0;
    batch.forEach((file) => {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (!exts.includes(ext)) {
        refuse(
          file.name,
          sprintf(
            /* translators: 1: file name, 2: list of allowed extensions */
            __('%1$s is not an allowed file type. Allowed: %2$s.', 'subtleforms'),
            file.name,
            exts.join(', ')
          )
        );
        return;
      }
      if (file.size > max) {
        refuse(
          file.name,
          sprintf(
            /* translators: 1: file name, 2: maximum size, e.g. 5 MB */
            __('%1$s is too big. The limit is %2$s.', 'subtleforms'),
            file.name,
            formatBytes(max)
          )
        );
        return;
      }
      accepted += 1;
      let replaced = '';
      if (!multiple && (latest.current.length || pending.length)) {
        // A valid new file replaces the one already in a single-file field.
        replaced = (latest.current[0] || pending[0]).name;
        pending.forEach((x) => {
          if (aborts.current[x.temp]) aborts.current[x.temp]();
          delete aborts.current[x.temp];
          dropThumb(x.temp);
        });
        latest.current.forEach((x) => dropThumb(x.id));
        latest.current = [];
        setPending([]);
        onChange([]);
      }
      const addedText = replaced
        ? sprintf(/* translators: 1: new file name, 2: old file name */ __('%1$s replaced %2$s.', 'subtleforms'), file.name, replaced)
        : sprintf(/* translators: %s: file name */ __('%s added.', 'subtleforms'), file.name);
      const temp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      if (isImage(file) && window.URL?.createObjectURL) thumbs.current[temp] = window.URL.createObjectURL(file);

      if (preview || !formId) {
        // The builder preview never stores files.
        const record = { id: `preview-${temp}`, name: file.name, size: file.size, type: file.type };
        if (thumbs.current[temp]) {
          thumbs.current[record.id] = thumbs.current[temp];
          delete thumbs.current[temp];
        }
        commit(record);
        announce(addedText);
        return;
      }
      announce(addedText);
      start(file, temp);
    });

    if (!multiple && picked.length > 1) {
      notes.push({ id: `${Date.now()}-one`, name: '', reason: __('Only one file can be added here.', 'subtleforms') });
    }
    setRefused(notes);
    if (notes.length) {
      const named = notes.filter((n) => n.name);
      announce(
        named.length
          ? sprintf(
              /* translators: 1: file name, 2: reason */
              __('%1$s refused: %2$s', 'subtleforms'),
              named[0].name,
              named[0].reason
            )
          : notes[0].reason
      );
    }
    if (!accepted && picked.length) {
      setZoneRefused(true);
      clearTimeout(refusedTimer.current);
      refusedTimer.current = setTimeout(() => setZoneRefused(false), 2000);
    }
  };

  const remove = (id) => {
    const gone = files.find((f) => f.id === id);
    dropThumb(id);
    onChange(files.filter((f) => f.id !== id));
    if (gone) announce(sprintf(/* translators: %s: file name */ __('%s removed.', 'subtleforms'), gone.name));
  };

  const cancel = (row) => {
    if (aborts.current[row.temp]) aborts.current[row.temp]();
    delete aborts.current[row.temp];
    dropThumb(row.temp);
    setPending((p) => p.filter((x) => x.temp !== row.temp));
    announce(sprintf(/* translators: %s: file name */ __('%s removed.', 'subtleforms'), row.name));
  };

  const describedBy = [error ? `${inputId}-error` : null, `${inputId}-hint`].filter(Boolean).join(' ');

  const hint = sprintf(
    /* translators: 1: allowed extensions, 2: maximum size */
    __('%1$s up to %2$s', 'subtleforms'),
    exts.map((e) => e.toUpperCase()).join(', '),
    formatBytes(max)
  );

  const openPicker = () => {
    if (inputRef.current) {
      inputRef.current.click();
    }
  };

  const showZone = multiple || files.length + pending.length === 0;

  const stop = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const dropProps = {
    onDragEnter: (e) => {
      stop(e);
      setDragOver(true);
    },
    onDragOver: (e) => {
      stop(e);
      setDragOver(true);
    },
    onDragLeave: (e) => {
      stop(e);
      if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false);
    },
    onDrop: (e) => {
      stop(e);
      setDragOver(false);
      addFiles(e.dataTransfer?.files);
    },
  };
  // A single-file field with a file has no zone: the row takes the drop.
  const rowProps = multiple ? {} : dropProps;
  const rowClass = dragOver && !multiple ? ' is-dragover' : '';

  return (
    <div className='subtleforms-upload'>
      <input
        ref={inputRef}
        id={inputId}
        name={fieldKey || undefined}
        type='file'
        className='subtleforms-input subtleforms-file-input'
        accept={accept}
        multiple={multiple}
        tabIndex={-1}
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
        aria-required={required}
        aria-invalid={!!(error || refused.length)}
        aria-describedby={describedBy}
      />

      {showZone && (
        <div
          role='button'
          tabIndex={0}
          aria-describedby={`${inputId}-hint`}
          className={['subtleforms-upload__zone', dragOver ? 'is-dragover' : '', zoneRefused ? 'is-refused' : '']
            .filter(Boolean)
            .join(' ')}
          onClick={openPicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openPicker();
            }
          }}
          {...dropProps}>
          <span>{multiple ? __('Drop files here or', 'subtleforms') : __('Drop a file here or', 'subtleforms')}</span>
          <span className='subtleforms-upload__select'>{multiple ? __('Select files', 'subtleforms') : __('Select file', 'subtleforms')}</span>
        </div>
      )}

      <p id={`${inputId}-hint`} className='subtleforms-upload__hint'>
        {hint}
      </p>

      {(files.length > 0 || pending.length > 0) && (
        <ul className='subtleforms-upload__list'>
          {files.map((f) => (
            <li key={f.id} className={`subtleforms-upload__item${rowClass}`} {...rowProps}>
              <Thumb name={f.name} thumb={thumbs.current[f.id]} />
              <span className='subtleforms-upload__name' title={f.name}>
                {f.name}
              </span>
              <span className='subtleforms-upload__size'>{formatBytes(f.size)}</span>
              {!multiple && (
                <button
                  type='button'
                  className='subtleforms-upload__action'
                  onClick={openPicker}
                  aria-label={sprintf(
                    /* translators: %s: file name */
                    __('Replace %s', 'subtleforms'),
                    f.name
                  )}>
                  {__('Replace', 'subtleforms')}
                </button>
              )}
              <button
                type='button'
                className='subtleforms-upload__remove'
                onClick={() => remove(f.id)}
                aria-label={sprintf(
                  /* translators: %s: file name */
                  __('Remove %s', 'subtleforms'),
                  f.name
                )}>
                ×
              </button>
            </li>
          ))}
          {pending.map((p) => (
            <li
              key={p.temp}
              className={['subtleforms-upload__item', p.status === 'failed' ? 'is-failed' : 'is-uploading'].join(' ') + rowClass}
              {...rowProps}>
              <Thumb name={p.name} thumb={thumbs.current[p.temp]} />
              <span className='subtleforms-upload__name' title={p.name}>
                {p.name}
              </span>
              <span className='subtleforms-upload__size'>{formatBytes(p.size)}</span>
              {p.status === 'failed' ? (
                <>
                  <span className='subtleforms-upload__failed'>
                    {sprintf(
                      /* translators: %s: file name */
                      __('%s could not be uploaded.', 'subtleforms'),
                      p.name
                    )}
                  </span>
                  <button type='button' className='subtleforms-upload__action' onClick={() => start(p.file, p.temp)}>
                    {__('Retry', 'subtleforms')}
                  </button>
                  <button
                    type='button'
                    className='subtleforms-upload__remove'
                    onClick={() => cancel(p)}
                    aria-label={sprintf(
                      /* translators: %s: file name */
                      __('Remove %s', 'subtleforms'),
                      p.name
                    )}>
                    ×
                  </button>
                </>
              ) : (
                <>
                  <span
                    className='subtleforms-upload__progress'
                    role='progressbar'
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={p.progress}
                    aria-label={sprintf(
                      /* translators: %s: file name */
                      __('Uploading %s', 'subtleforms'),
                      p.name
                    )}>
                    <span style={{ width: `${p.progress}%` }} />
                  </span>
                  <span className='subtleforms-upload__percent'>{p.progress}%</span>
                  <button type='button' className='subtleforms-upload__action' onClick={() => cancel(p)}>
                    {__('Cancel', 'subtleforms')}
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {refused.length > 0 && (
        <ul className='subtleforms-upload__errors'>
          {refused.map((n) => (
            <li key={n.id} className='subtleforms-upload__error'>
              <span>{n.reason}</span>
              <button
                type='button'
                className='subtleforms-upload__dismiss'
                onClick={() => setRefused((r) => r.filter((x) => x.id !== n.id))}
                aria-label={__('Dismiss', 'subtleforms')}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className='subtleforms-sr-only' role='status' aria-live='polite' aria-atomic='true'>
        {announcement}
      </div>
    </div>
  );
}
