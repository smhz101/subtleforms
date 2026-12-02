import '../../../shared/extend';
import * as kit from './index';

/**
 * Put the list building blocks on `window.SubtleFormsExtend.ui` so an add-on
 * view looks like the Submissions list. Available since 2.15.0; add-ons check
 * for it.
 *
 * @param {Object} target The object to add them to; defaults to `window.SubtleFormsExtend`.
 * @return {Object} The object.
 */
export function exposeUi(target = typeof window !== 'undefined' ? window.SubtleFormsExtend : null) {
  if (target) {
    const { EntryShell, ...ui } = kit;
    target.ui = ui;
  }
  return target;
}

exposeUi();
