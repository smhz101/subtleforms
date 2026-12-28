/**
 * The name people read is "Subtle Forms". Code identifiers keep "SubtleForms".
 */
const fs = require('fs');
const path = require('path');
const { DEFAULT_NAME } = require('../../resources/admin/utils/branding');

const ROOT = path.resolve(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

// The leading string arguments of a translation call, in PHP or JS.
const STRING = `(?:'(?:\\\\[\\s\\S]|[^'\\\\])*'|"(?:\\\\[\\s\\S]|[^"\\\\])*")`;
const CALL = new RegExp(
  `(?<![\\w$])(?:__|_e|_x|_ex|_n|_nx|_n_noop|_nx_noop|esc_html__|esc_html_e|esc_html_x|esc_attr__|esc_attr_e|esc_attr_x)\\(\\s*(${STRING}(?:\\s*,\\s*${STRING})*)`,
  'g'
);

const oldNames = (source) =>
  [...source.matchAll(CALL)].map((m) => m[1]).filter((text) => text.replace(/X-SubtleForms-Signature/g, '').includes('SubtleForms'));

function sources(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return sources(file);
    return /\.(php|jsx?)$/.test(file) && !/\.test\.jsx?$/.test(file) ? [file] : [];
  });
}

describe('the visible plugin name', () => {
  it('the scan finds the old name, and allows the signature header', () => {
    expect(oldNames("__( 'Rate SubtleForms', 'subtleforms' )")).toHaveLength(1);
    expect(oldNames("_n('One', 'SubtleForms\\'s %s', n, 'subtleforms')")).toHaveLength(1);
    expect(oldNames("__('Adds an X-SubtleForms-Signature header.', 'subtleforms')")).toEqual([]);
  });

  it('no translatable string uses "SubtleForms"', () => {
    const found = ['subtleforms.php', ...sources('src'), ...sources('resources')].flatMap((file) =>
      oldNames(read(file)).map((text) => `${file}: ${text}`)
    );
    expect(found).toEqual([]);
  });

  it('the header, the block and both branding defaults agree', () => {
    const block = JSON.parse(read('resources/blocks/form/block.json'));
    expect(DEFAULT_NAME).toBe('Subtle Forms');
    expect(read('subtleforms.php')).toMatch(/^ \* Plugin Name: Subtle Forms$/m);
    expect(read('src/Admin/AdminMenu.php')).toMatch(new RegExp(`'name'\\s*=> '${DEFAULT_NAME}'`));
    expect(block.title).toBe(DEFAULT_NAME);
    expect(block.name).toBe('subtleforms/form');
    expect(block.keywords).toEqual(expect.arrayContaining(['subtleforms', 'subtle forms']));
  });
});
