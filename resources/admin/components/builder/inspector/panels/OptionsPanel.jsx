/**
 * Choices editor for Dropdown, Radio Buttons, Checkboxes and Picture Choice.
 * A Picture Choice field edits its labels here; the images are edited by
 * the add-on that provides the field, and an image already saved on an
 * option is kept.
 *
 * - Drag the handle (or use Alt+↑/↓) to reorder.
 * - "Show values" reveals the stored value beside each label; values are
 *   generated from labels until you edit them.
 * - Tick the circle/box to make an option selected by default.
 * - "Paste list" (the Choices section's header action) swaps the list for a
 *   textarea (one option per line, `Label|value` to set a value). The
 *   section owns that switch, so it is passed in as `bulk` and `onBulkChange`.
 */

import { useState, useMemo, useRef, useEffect } from '@wordpress/element';
import { Button, TextareaControl } from '../../../../ui/controls';
import Toggle from '../controls/Toggle';
import { __, sprintf } from '@wordpress/i18n';
import { nanoid } from 'nanoid';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Icon from '../../../../ui/Icon';
import { getChoiceType } from '../../../../../shared/extend';
import PropertyRow, { useRowIds } from '../PropertyRow';
import { GripGlyph } from '../glyphs';

const BUILT_IN_CHOICE_TYPES = ['radio', 'multiple_choice', 'dropdown', 'select', 'picture_choice'];

/** Whether a field type uses the options editor (built in, or an add-on's registerChoiceType). */
export function isChoiceType(type) {
  return BUILT_IN_CHOICE_TYPES.includes(type) || !!getChoiceType(type);
}

const slugify = (text) =>
  String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || `option_${nanoid(6)}`;

function OptionRow({
  option,
  index,
  count,
  isDefault,
  multiple,
  showValues,
  extraInputs = [],
  disabled,
  onChange,
  onRemove,
  onToggleDefault,
  onMove,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: option._sid, disabled });

  return (
    <li
      ref={setNodeRef}
      className={`sf-options__row${isDragging ? ' is-dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button
        type='button'
        className='sf-options__handle'
        aria-label={__('Drag to reorder', 'subtleforms')}
        disabled={disabled}
        onKeyDown={(e) => {
          if (e.altKey && e.key === 'ArrowUp' && index > 0) {
            e.preventDefault();
            onMove(index, index - 1);
          }
          if (e.altKey && e.key === 'ArrowDown' && index < count - 1) {
            e.preventDefault();
            onMove(index, index + 1);
          }
        }}
        {...attributes}
        {...listeners}>
        <GripGlyph size={14} />
      </button>

      <button
        type='button'
        className={`sf-options__default${multiple ? ' is-multiple' : ''}${isDefault ? ' is-checked' : ''}`}
        aria-pressed={isDefault}
        aria-label={
          isDefault
            ? __('Selected by default. Click to clear.', 'subtleforms')
            : __('Select by default', 'subtleforms')
        }
        title={__('Selected by default', 'subtleforms')}
        disabled={disabled}
        onClick={onToggleDefault}>
        {isDefault && <Icon.Check size={11} />}
      </button>

      <div className='sf-options__inputs'>
        <input
          type='text'
          className='sf-options__input'
          value={option.label ?? ''}
          placeholder={__('Label', 'subtleforms')}
          aria-label={sprintf(
            /* translators: %d: option number */
            __('Option %d label', 'subtleforms'),
            index + 1
          )}
          disabled={disabled}
          onChange={(e) => {
            const label = e.target.value;
            const next = { ...option, label };
            // Keep values in step with labels until someone sets a value by hand.
            const auto =
              !option.value ||
              /^option_[A-Za-z0-9_-]{4,}$/.test(option.value) ||
              option.value === slugify(option.label);
            if (auto) next.value = slugify(label);
            onChange(next);
          }}
        />
        {showValues && (
          <input
            type='text'
            className='sf-options__input sf-options__input--value'
            value={option.value ?? ''}
            placeholder={__('Value', 'subtleforms')}
            aria-label={sprintf(
              /* translators: %d: option number */
              __('Option %d value', 'subtleforms'),
              index + 1
            )}
            disabled={disabled}
            onChange={(e) =>
              onChange({ ...option, value: e.target.value })
            }
          />
        )}
      </div>

      {extraInputs.map((attr) => (
        <span key={attr.key} className='sf-options__attribute'>
          <input
            type={attr.inputType === 'number' ? 'number' : 'text'}
            min={attr.min}
            step={attr.step}
            inputMode={attr.inputType === 'number' ? 'decimal' : undefined}
            className='sf-options__input sf-options__input--attribute'
            value={option[attr.key] ?? ''}
            placeholder={attr.placeholder || ''}
            aria-label={sprintf(
              /* translators: 1: option number, 2: name of the setting */
              __('Option %1$d %2$s', 'subtleforms'),
              index + 1,
              attr.label || attr.key
            )}
            disabled={disabled}
            onChange={(e) => {
              const raw = e.target.value;
              const value = attr.inputType === 'number' ? (raw === '' ? '' : Number(raw)) : raw;
              onChange({ ...option, [attr.key]: value });
            }}
          />
        </span>
      ))}

      <Button
        className='sf-options__remove'
        icon={<Icon.Close size={14} />}
        label={__('Remove option', 'subtleforms')}
        size='small'
        disabled={disabled || count <= 1}
        onClick={onRemove}
      />
    </li>
  );
}

export default function OptionsPanel({ field, onUpdate, isReadOnly, bulk: bulkProp, onBulkChange }) {
  const [showValues, setShowValues] = useState(false);
  const [bulkOwn, setBulkOwn] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const showValuesIds = useRowIds();
  // The section header can own the switch; used on its own, the panel keeps it.
  const controlled = typeof onBulkChange === 'function';
  const bulk = controlled ? !!bulkProp : bulkOwn;
  const setBulk = controlled ? onBulkChange : setBulkOwn;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Row identity must not follow the stored value. Typing a label rewrites
  // that value (until it is customised), and a value-based key remounts the
  // input after every letter.
  const rowIds = useRef([]);
  const options = useMemo(() => {
    const list = Array.isArray(field?.options) ? field.options : [];
    const ids = list.map((_, i) => rowIds.current[i] || `opt_${nanoid(8)}`);
    rowIds.current = ids;
    return list.map((opt, i) => ({ ...opt, _sid: ids[i] }));
  }, [field?.options]);

  const wasBulk = useRef(false);
  useEffect(() => {
    if (bulk && !wasBulk.current) {
      setBulkText(bulkTextFromOptions());
    }
    wasBulk.current = bulk;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bulk]);

  if (!field || !isChoiceType(field.type)) {
    return null;
  }

  const addonChoice = getChoiceType(field.type);
  const attributes = addonChoice?.attributes || [];
  const multiple =
    addonChoice
      ? (typeof addonChoice.multiple === 'function' ? !!addonChoice.multiple(field) : false)
      : field.type === 'multiple_choice'
      ? field.allowMultiple !== false
      : field.type === 'picture_choice'
        ? field.allowMultiple === true
        : false;

  const defaults = String(field.defaultValue ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

  const strip = (list) =>
    list.map(({ _sid, ...rest }) => rest); // eslint-disable-line no-unused-vars

  const commit = (list) => onUpdate({ options: strip(list) });

  const toggleDefault = (value) => {
    let next;
    if (multiple) {
      next = defaults.includes(value)
        ? defaults.filter((v) => v !== value)
        : [...defaults, value];
    } else {
      next = defaults.includes(value) ? [] : [value];
    }
    onUpdate({ defaultValue: next.join(',') });
  };

  const move = (from, to) => commit(arrayMove(options, from, to));

  // The pasted-list editor starts from the current options. It opens when the
  // section header asks for it (bulk turns true), not from a button here.
  const bulkTextFromOptions = () =>
    options
      .map((o) => {
        const base = o.value && o.value !== slugify(o.label) ? `${o.label}|${o.value}` : o.label;
        if (!attributes.length) return base;
        const custom = o.value && o.value !== slugify(o.label) ? o.value : '';
        return [o.label, custom, ...attributes.map((a) => o[a.key] ?? '')].join('|');
      })
      .join('\n');

  const applyBulk = () => {
    const next = bulkText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [label, value, ...extra] = line.split('|').map((p) => p.trim());
        const existing = options.find((o) => o.label === label);
        const next = {
          ...(existing || {}),
          label,
          value: value || existing?.value || slugify(label),
        };
        attributes.forEach((attr, i) => {
          const raw = extra[i];
          if (raw === undefined || raw === '') return;
          next[attr.key] = attr.inputType === 'number' ? Number(raw) || 0 : raw;
        });
        return next;
      });
    if (next.length) commit(next);
    setBulk(false);
  };

  return (
    <div className='sf-options'>
      {bulk ? (
        <div className='sf-options__bulk'>
          <TextareaControl
            __nextHasNoMarginBottom
            label={__('One option per line', 'subtleforms')}
            help={
              addonChoice?.bulkHelp || __('Use Label|value to set a stored value.', 'subtleforms')
            }
            rows={8}
            value={bulkText}
            onChange={setBulkText}
          />
          <div className='sf-options__bulk-actions'>
            <Button variant='primary' size='compact' onClick={applyBulk}>
              {__('Apply', 'subtleforms')}
            </Button>
            {!controlled && (
              <Button variant='tertiary' size='compact' onClick={() => setBulk(false)}>
                {__('Cancel', 'subtleforms')}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className='sf-options__box'>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={({ active, over }) => {
              if (!over || active.id === over.id) return;
              const from = options.findIndex((o) => o._sid === active.id);
              const to = options.findIndex((o) => o._sid === over.id);
              if (from > -1 && to > -1) move(from, to);
            }}>
            <SortableContext
              items={options.map((o) => o._sid)}
              strategy={verticalListSortingStrategy}>
              <ul className='sf-options__list'>
                {options.map((option, index) => (
                  <OptionRow
                    key={option._sid}
                    option={option}
                    index={index}
                    count={options.length}
                    isDefault={defaults.includes(option.value)}
                    multiple={multiple}
                    showValues={showValues}
                    extraInputs={attributes}
                    disabled={isReadOnly}
                    onMove={move}
                    onChange={(next) => {
                      const list = [...options];
                      list[index] = next;
                      commit(list);
                    }}
                    onRemove={() => commit(options.filter((_, i) => i !== index))}
                    onToggleDefault={() => toggleDefault(option.value)}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          <button
            type='button'
            className='sf-options__add'
            disabled={isReadOnly}
            onClick={() => {
              const n = options.length + 1;
              const label = sprintf(
                /* translators: %d: option number */
                __('Option %d', 'subtleforms'),
                n
              );
              commit([
                ...options,
                {
                  label,
                  value: `option_${nanoid(6)}`,
                  ...Object.fromEntries(attributes.filter((a) => a.defaultValue !== undefined).map((a) => [a.key, a.defaultValue])),
                },
              ]);
            }}>
            <Icon.Plus size={14} />
            <span>{__('Add choice', 'subtleforms')}</span>
          </button>
        </div>
      )}

      <PropertyRow label={__('Show values', 'subtleforms')} ids={showValuesIds}>
        <span className='sf-prow__toggle'>
          <Toggle
            id={showValuesIds.id}
            checked={showValues}
            disabled={bulk}
            onChange={(event) => setShowValues(event.target.checked)}
          />
        </span>
      </PropertyRow>
    </div>
  );
}
