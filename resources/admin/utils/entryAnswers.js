/**
 * Where each answer of an entry goes on the entry screen, read from the form
 * schema: steps, headings, and the keys the schema does not know. Every answer
 * key lands in exactly one place.
 */

import { columnFields } from '../../frontend/utils/columnFields';

const STEP_TYPES = ['step', 'form_step'];
const HEADING_TYPES = ['section', 'section_break', 'heading'];
// A Repeater's children are answered inside its groups.
const REPEATER = 'repeat_container';

const nodeTitle = (node) => node.config?.title || node.title || node.config?.label || node.label || '';

const childLists = (node) => [
  ...(Array.isArray(node.children) ? node.children : []),
  ...(Array.isArray(node.fields) ? node.fields : []),
  ...(Array.isArray(node.columns) ? node.columns : []).flatMap(columnFields),
];

/**
 * @param {Object}   schema Form schema.
 * @param {string[]} keys   Answer keys, in stored order.
 * @return {Object} `{ steps: [ { key, title, keys } ], before, groups: [ { key, title, keys } ], unknown: [] }`.
 *                  `before` holds known keys above the first step, `groups` the
 *                  rest outside steps.
 */
export function layoutAnswers(schema, keys) {
  const wanted = new Set(keys);
  const seen = new Set();
  const steps = [];
  const before = [];
  const groups = [];
  let headings = false;
  let step = null;
  let group = null;

  const open = (title) => {
    group = { key: `group-${steps.length}-${before.length + groups.length}-${title}`, title, keys: [] };
    if (step) step.groups.push(group);
    else (steps.length ? groups : before).push(group);
  };

  const walk = (list) => {
    (list || []).forEach((node) => {
      if (!node || typeof node !== 'object') return;
      if (STEP_TYPES.includes(node.type)) {
        step = { key: `step-${steps.length}`, title: nodeTitle(node), groups: [] };
        steps.push(step);
        group = null;
        walk(childLists(node));
        step = null;
        group = null;
        return;
      }
      const key = node.config?.key || node.key;
      if (HEADING_TYPES.includes(node.type)) {
        headings = true;
        open(nodeTitle(node));
        const children = childLists(node);
        if (children.length) {
          walk(children);
          open('');
        }
        return;
      }
      if (key && wanted.has(key) && !seen.has(key)) {
        seen.add(key);
        if (!group) open('');
        group.keys.push(key);
      }
      if (node.type !== REPEATER) walk(childLists(node));
    });
  };
  walk(schema?.fields);

  return { steps, before, groups, headings, unknown: keys.filter((key) => !seen.has(key)) };
}
