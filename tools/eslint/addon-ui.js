/**
 * Shared ESLint config (2.16.0): admin code gets these controls from the
 * SubtleForms design system (`window.SubtleFormsExtend.ui`), not from
 * `@wordpress/components`.
 */
const names = [
  'Button',
  'IconButton',
  'TextControl',
  'TextareaControl',
  'NumberControl',
  '__experimentalNumberControl',
  'SelectControl',
  'ComboboxControl',
  'CheckboxControl',
  'RadioControl',
  'ToggleControl',
  'DateTimePicker',
  'ColorPicker',
];

module.exports = {
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: [
          {
            name: '@wordpress/components',
            importNames: names,
            message: 'Use window.SubtleFormsExtend.ui (SubtleForms design system).',
          },
        ],
      },
    ],
  },
};
