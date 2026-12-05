import { createContext, useContext, useEffect, useMemo, useRef } from '@wordpress/element';

/** Settings provides the setter; outside Settings the hook does nothing. */
export const SettingsSaveContext = createContext(null);

/**
 * Let an add-on Settings tab use the Save button, save bar and Ctrl/Cmd+S of
 * Settings. Call it inside the tab component.
 *
 * @param {Object}   options
 * @param {boolean}  options.hasChanges Unsaved edits exist.
 * @param {Function} options.onSave     Returns a promise; a rejection keeps the changes.
 * @param {Function} options.onDiscard  Resets the tab to what was saved.
 */
export default function useSettingsSave({ hasChanges, onSave, onDiscard }) {
  const register = useContext(SettingsSaveContext);
  const latest = useRef({ onSave, onDiscard });
  latest.current = { onSave, onDiscard };
  const dirty = !!hasChanges;
  const entry = useMemo(
    () => ({
      hasChanges: dirty,
      save: () => Promise.resolve(latest.current.onSave?.()),
      discard: () => latest.current.onDiscard?.(),
    }),
    [dirty]
  );
  useEffect(() => {
    if (!register) return undefined;
    register(entry);
    return () => register(null);
  }, [register, entry]);
}
