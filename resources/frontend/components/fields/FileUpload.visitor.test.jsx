/**
 * Visitor side of the upload fields: drop zone, checks before upload,
 * previews, announcements and the keyboard.
 */
import { createRoot, useState } from '@wordpress/element';
import { act } from 'react';
import FileUpload, { formatBytes, allowedExtensions, fileKind } from './FileUpload';

global.IS_REACT_ACT_ENVIRONMENT = true;

const file = (name, size = 100, type = '') => {
  const f = new File(['x'], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

function Harness(props) {
  const [value, setValue] = useState([]);
  return <FileUpload inputId='f1' field={{ type: 'file_upload', key: 'docs' }} config={{ key: 'docs' }} value={value} onChange={setValue} {...props} />;
}

function mount(props) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(<Harness {...props} />));
  return { container, unmount: () => { act(() => root.unmount()); container.remove(); } };
}

function drop(container, files) {
  const zone = container.querySelector('.subtleforms-upload__zone') || container.querySelector('.subtleforms-upload__item');
  const e = new Event('drop', { bubbles: true, cancelable: true });
  e.dataTransfer = { files };
  act(() => { zone.dispatchEvent(e); });
}

function mountWithForm(Ctx) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(
    <Ctx.Provider value={{ formId: 7, preview: false }}>
      <Harness />
    </Ctx.Provider>
  ));
  return { container, unmount: () => { act(() => root.unmount()); container.remove(); } };
}

const status = (c) => c.querySelector('[role="status"]').textContent;

let created;
let revoked;
beforeEach(() => {
  created = 0;
  revoked = [];
  window.URL.createObjectURL = () => `blob:test-${++created}`;
  window.URL.revokeObjectURL = (u) => revoked.push(u);
});

test('several files are added when the field allows multiple', () => {
  const { container, unmount } = mount({ multiple: true });
  drop(container, [file('a.pdf'), file('b.jpg', 10, 'image/jpeg')]);
  expect(container.querySelectorAll('.subtleforms-upload__item')).toHaveLength(2);
  expect(container.querySelector('input[type="file"]').multiple).toBe(true);
  expect(status(container)).toBe('b.jpg added.');
  unmount();
});

test('a single file field keeps only the first file and says so', () => {
  const { container, unmount } = mount({});
  drop(container, [file('a.pdf'), file('b.pdf')]);
  expect(container.querySelectorAll('.subtleforms-upload__item')).toHaveLength(1);
  expect(container.textContent).toContain('a.pdf');
  expect(container.textContent).not.toContain('b.pdf');
  expect(container.textContent).toContain('Only one file can be added here.');
  unmount();
});

test('a too big file is refused with its name and the limit', () => {
  const { container, unmount } = mount({ config: { key: 'docs', maxSize: 1024 * 1024 } });
  drop(container, [file('big.pdf', 2 * 1024 * 1024)]);
  expect(container.querySelectorAll('.subtleforms-upload__item')).toHaveLength(0);
  expect(container.querySelector('.subtleforms-upload__errors').textContent).toContain('big.pdf is too big. The limit is 1 MB.');
  expect(container.querySelector('.is-refused')).not.toBeNull();
  expect(status(container)).toBe('big.pdf refused: big.pdf is too big. The limit is 1 MB.');
  unmount();
});

test('a wrong type is refused and the refusal can be dismissed', () => {
  const { container, unmount } = mount({ config: { key: 'docs', allowedExtensions: 'pdf, jpg' } });
  drop(container, [file('a.exe')]);
  expect(container.textContent).toContain('a.exe is not an allowed file type. Allowed: pdf, jpg.');
  act(() => { container.querySelector('.subtleforms-upload__dismiss').click(); });
  expect(container.querySelector('.subtleforms-upload__errors')).toBeNull();
  unmount();
});

test('the refused state ends after two seconds', () => {
  jest.useFakeTimers();
  const { container, unmount } = mount({});
  drop(container, [file('a.exe')]);
  expect(container.querySelector('.is-refused')).not.toBeNull();
  act(() => { jest.advanceTimersByTime(2100); });
  expect(container.querySelector('.is-refused')).toBeNull();
  unmount();
  jest.useRealTimers();
});

test('an image gets a thumbnail, other files an icon, and remove revokes the URL', () => {
  const { container, unmount } = mount({ multiple: true });
  drop(container, [file('p.png', 10, 'image/png'), file('s.xlsx')]);
  expect(container.querySelectorAll('img.subtleforms-upload__thumb')).toHaveLength(1);
  expect(container.querySelectorAll('.subtleforms-upload__icon svg')).toHaveLength(1);
  act(() => { container.querySelector('[aria-label="Remove p.png"]').click(); });
  expect(revoked).toEqual(['blob:test-1']);
  expect(status(container)).toBe('p.png removed.');
  unmount();
});

test('unmounting revokes the remaining object URLs', () => {
  const { container, unmount } = mount({});
  drop(container, [file('p.png', 10, 'image/png')]);
  unmount();
  expect(revoked).toEqual(['blob:test-1']);
});

test('Enter and Space on the zone open the picker', () => {
  const { container, unmount } = mount({});
  const input = container.querySelector('input[type="file"]');
  const click = jest.spyOn(input, 'click').mockImplementation(() => {});
  const zone = container.querySelector('.subtleforms-upload__zone');
  expect(zone.getAttribute('role')).toBe('button');
  expect(zone.tabIndex).toBe(0);
  act(() => { zone.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  act(() => { zone.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); });
  expect(click).toHaveBeenCalledTimes(2);
  unmount();
});

test('sizes use 1024 steps', () => {
  expect(formatBytes(240 * 1024)).toBe('240 KB');
  expect(formatBytes(3.4 * 1024 * 1024)).toBe('3.4 MB');
});

test('sizes drop the .0 on whole numbers', () => {
  expect(formatBytes(2097152)).toBe('2 MB');
  expect(formatBytes(512 * 1024 * 1024)).toBe('512 MB');
  expect(formatBytes(1572864)).toBe('1.5 MB');
  expect(formatBytes(245760)).toBe('240 KB');
});

test('drop text and button follow single or multiple', () => {
  const one = mount({});
  expect(one.container.textContent).toContain('Drop a file here or');
  expect(one.container.textContent).toContain('Select file');
  expect(one.container.textContent).not.toContain('Select files');
  one.unmount();
  const many = mount({ multiple: true });
  expect(many.container.textContent).toContain('Drop files here or');
  expect(many.container.textContent).toContain('Select files');
  many.unmount();
});

test('a new file replaces the uploaded one in a single file field', () => {
  const { container, unmount } = mount({ preview: false });
  drop(container, [file('a.png', 10, 'image/png')]);
  drop(container, [file('b.pdf')]);
  const items = container.querySelectorAll('.subtleforms-upload__item');
  expect(items).toHaveLength(1);
  expect(container.textContent).toContain('b.pdf');
  expect(items[0].textContent).not.toContain('a.png');
  expect(revoked).toEqual(['blob:test-1']);
  expect(status(container)).toBe('b.pdf replaced a.png.');
  unmount();
});

test('a file dropped on the row replaces it and the row shows the drag state', () => {
  const { container, unmount } = mount({});
  drop(container, [file('a.pdf')]);
  expect(container.querySelector('.subtleforms-upload__zone')).toBeNull();
  const row = container.querySelector('.subtleforms-upload__item');
  act(() => { row.dispatchEvent(new Event('dragenter', { bubbles: true, cancelable: true })); });
  expect(container.querySelector('.subtleforms-upload__item').classList).toContain('is-dragover');
  drop(container, [file('b.pdf')]);
  expect(container.querySelectorAll('.subtleforms-upload__item')).toHaveLength(1);
  expect(container.querySelector('.subtleforms-upload__item').textContent).toContain('b.pdf');
  expect(container.querySelector('.subtleforms-upload__item').classList).not.toContain('is-dragover');
  unmount();
});

test('a refused new file keeps the current one', () => {
  const { container, unmount } = mount({});
  drop(container, [file('a.pdf')]);
  drop(container, [file('b.exe')]);
  expect(container.querySelectorAll('.subtleforms-upload__item')).toHaveLength(1);
  expect(container.textContent).toContain('a.pdf');
  expect(container.textContent).toContain('b.exe is not an allowed file type.');
  unmount();
});

test('a new file replaces one that is still uploading and aborts it', () => {
  const abort = jest.fn();
  const sent = [];
  window.XMLHttpRequest = function () {
    this.upload = {};
    this.open = () => {};
    this.setRequestHeader = () => {};
    this.send = () => sent.push(this);
    this.abort = () => { abort(); this.onabort(); };
  };
  const Ctx = require('./contexts').FormContext;
  const { container, unmount } = mountWithForm(Ctx);
  drop(container, [file('a.pdf')]);
  expect(container.textContent).toContain('a.pdf');
  drop(container, [file('b.pdf')]);
  expect(abort).toHaveBeenCalledTimes(1);
  expect(sent).toHaveLength(2);
  const rows = container.querySelectorAll('.subtleforms-upload__item');
  expect(rows).toHaveLength(1);
  expect(rows[0].textContent).toContain('b.pdf');
  expect(status(container)).toBe('b.pdf replaced a.pdf.');
  unmount();
});

test('extensions are normalized', () => {
  const exts = allowedExtensions('file_upload', { allowedExtensions: ' .PDF, jpg ' });
  expect(exts).toEqual(['pdf', 'jpg']);
  const { container, unmount } = mount({ multiple: true, config: { key: 'docs', allowedExtensions: '.PDF, jpg' } });
  drop(container, [file('a.pdf'), file('b.JPG')]);
  expect(container.querySelectorAll('.subtleforms-upload__item')).toHaveLength(2);
  unmount();
});

test('icons follow the file type', () => {
  expect(fileKind('a.csv')).toBe('spreadsheet');
  expect(fileKind('a.zip')).toBe('archive');
  expect(fileKind('a.mp3')).toBe('audio');
  expect(fileKind('a.mp4')).toBe('video');
  expect(fileKind('a.pdf')).toBe('document');
  expect(fileKind('a.xyz')).toBe('generic');
});

test('the server limit lowers the field limit', () => {
  window.subtleformsFrontend = { maxUploadSize: 1024 * 1024 };
  const { container, unmount } = mount({ config: { key: 'docs', maxSize: 50 * 1024 * 1024 } });
  expect(container.textContent).toContain('up to 1 MB');
  unmount();
  delete window.subtleformsFrontend;
});

test('an empty max size uses the server limit', () => {
  window.subtleformsFrontend = { maxUploadSize: 64 * 1024 * 1024 };
  const { container, unmount } = mount({ field: { type: 'image_upload', key: 'pic' }, config: { key: 'pic', maxSize: '' } });
  expect(container.textContent).toContain('up to 64 MB');
  drop(container, [file('big.png', 30 * 1024 * 1024, 'image/png')]);
  expect(container.querySelectorAll('.subtleforms-upload__item')).toHaveLength(1);
  unmount();
  delete window.subtleformsFrontend;
});
