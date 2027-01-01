import { readFileSync } from 'fs';
import { resolve } from 'path';
import Icon from '../../ui/Icon';
import { getExtensionIcon } from './extensionIcons';

test('every built-in extension has an icon of its own', () => {
  const php = readFileSync(resolve(__dirname, '../../../../src/Extensions/Catalog.php'), 'utf8');
  const names = [
    ...[...php.matchAll(/'icon'\s*=> '([a-z-]+)'/g)].map((m) => m[1]),
    ...[...php.matchAll(/array\( '(?:starter|pro|agency)', .*, '([a-z-]+)' \),$/gm)].map((m) => m[1]),
  ];
  expect(names.length).toBeGreaterThan(15);
  names.forEach((name) => {
    expect([name, typeof getExtensionIcon(name)]).not.toEqual([name, 'undefined']);
    expect([name, getExtensionIcon(name) === Icon.Puzzle]).toEqual([name, false]);
  });
});

test('an unknown name gets the puzzle piece', () => {
  expect(getExtensionIcon('something-new')).toBe(Icon.Puzzle);
  expect(getExtensionIcon('constructor')).toBe(Icon.Puzzle);
  expect(getExtensionIcon(undefined)).toBe(Icon.Puzzle);
});
