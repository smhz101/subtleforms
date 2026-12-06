/**
 * Every export of window.SubtleFormsExtend.ui has a gallery section, so a new
 * kit component cannot skip the gallery and its screenshot baselines.
 */
jest.mock('../../../components/DataTable.scss', () => ({}));
jest.mock('../../../components/IconAction.scss', () => ({}));
jest.mock('../../../components/ActionBar.scss', () => ({}));
jest.mock('./gallery.scss', () => ({}));
import '../expose';
import { SECTIONS } from './sections';

test('every export of window.SubtleFormsExtend.ui has a gallery section', () => {
  const missing = Object.keys(window.SubtleFormsExtend.ui).filter((name) => !SECTIONS[name]);
  expect(missing).toEqual([]);
});

test('the gallery has no section for a name the kit does not export', () => {
  const extra = Object.keys(SECTIONS).filter((name) => !window.SubtleFormsExtend.ui[name]);
  expect(extra).toEqual([]);
});
