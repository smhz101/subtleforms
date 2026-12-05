/** @jest-environment node */
const { Linter } = require('eslint');
const config = require('./addon-ui');

const lint = (code) => {
  const linter = new Linter();
  return linter.verify(code, { ...config, parserOptions: { ecmaVersion: 2022, sourceType: 'module' } });
};

describe('addon-ui lint config', () => {
  test('flags a control imported from @wordpress/components', () => {
    const out = lint("import { Button, Spinner } from '@wordpress/components';");
    expect(out).toHaveLength(1);
    expect(out[0].message).toContain('Use window.SubtleFormsExtend.ui (SubtleForms design system).');
  });

  test('flags every name once', () => {
    const out = lint("import { TextControl, SelectControl, ColorPicker } from '@wordpress/components';");
    expect(out).toHaveLength(3);
  });

  test('allows other components and the design system', () => {
    expect(lint("import { Spinner, Panel } from '@wordpress/components';")).toHaveLength(0);
    expect(lint("import { Button } from '../ui/controls';")).toHaveLength(0);
  });
});
