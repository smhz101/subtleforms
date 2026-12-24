/**
 * Row action icons: each tooltip shows its own button's label, and only one
 * tooltip is ever on screen (a "Move to Trash" label once showed over Star).
 */
jest.mock('./IconAction.scss', () => ({}));
import { act } from 'react';
import { createElement, render, unmountComponentAtNode } from '@wordpress/element';
import { screen, fireEvent } from '@testing-library/dom';
import SubmissionRowActions, { SubmissionStar } from './SubmissionRowActions';
import { tooltipPosition } from './IconAction';

jest.mock('../ui', () => {
  const stub = () => null;
  return { Icon: new Proxy({}, { get: () => stub }) };
});

describe('SubmissionStar tooltip', () => {
  let host;
  const props = (submission = {}) => ({
    submission: { id: 7, status: 'completed', starred: 0, is_read: 1, ...submission },
    onMark: jest.fn(),
  });

  beforeEach(() => {
    jest.useFakeTimers();
    host = document.createElement('div');
    document.body.appendChild(host);
  });
  afterEach(() => {
    unmountComponentAtNode(host);
    host.remove();
    jest.useRealTimers();
  });

  const mount = async (p) => {
    await act(async () => {
      render(createElement(SubmissionStar, p), host);
    });
  };

  test('the star shows its own label as its tooltip and hides it on leave', async () => {
    await mount(props());
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-label')).toBe('Star');
    await act(async () => {
      fireEvent.pointerOver(button);
      jest.advanceTimersByTime(500);
    });
    const tips = screen.getAllByRole('tooltip');
    expect(tips).toHaveLength(1);
    expect(tips[0].textContent).toBe('Star');
    await act(async () => {
      fireEvent.pointerOut(button, { relatedTarget: document.body });
    });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  test('keyboard focus shows the label and blur hides it', async () => {
    await mount(props());
    const button = screen.getByRole('button');
    // jsdom does not model :focus-visible, so say the focus came from the keyboard.
    jest.spyOn(button, 'matches').mockReturnValue(true);
    await act(async () => {
      fireEvent.focusIn(button);
      jest.advanceTimersByTime(10);
    });
    expect(screen.getByRole('tooltip').textContent).toBe('Star');
    await act(async () => {
      fireEvent.focusOut(button);
    });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  test('label and press state follow the entry', async () => {
    await mount(props({ starred: 1 }));
    const button = screen.getByRole('button');
    expect(button.getAttribute('aria-label')).toBe('Remove star');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });

  test('an unstarred entry is not pressed', async () => {
    await mount(props());
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false');
  });

  test('clicking stars or unstars that entry and does not open the row', async () => {
    const p = props();
    const rowClick = jest.fn();
    await act(async () => {
      render(createElement('div', { onClick: rowClick }, createElement(SubmissionStar, p)), host);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button'));
    });
    expect(p.onMark).toHaveBeenCalledWith(7, 'star');
    expect(rowClick).not.toHaveBeenCalled();

    const q = props({ starred: 1 });
    await act(async () => {
      render(createElement(SubmissionStar, q), host);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button'));
    });
    expect(q.onMark).toHaveBeenCalledWith(7, 'unstar');
  });
});

describe('SubmissionRowActions menu', () => {
  let host;
  const props = (submission = {}, extra = {}) => ({
    submission: { id: 7, status: 'completed', starred: 0, is_read: 1, ...submission },
    hardDelete: false,
    onView: jest.fn(),
    onMark: jest.fn(),
    onRestore: jest.fn(),
    onTrash: jest.fn(),
    onDelete: jest.fn(),
    ...extra,
  });

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });
  afterEach(() => {
    unmountComponentAtNode(host);
    host.remove();
  });

  const mount = async (p, wrap) => {
    const el = createElement(SubmissionRowActions, p);
    await act(async () => {
      render(wrap ? wrap(el) : el, host);
    });
  };
  const toggle = () => screen.getByRole('button', { name: 'More actions for entry #7' });
  const open = async () => {
    await act(async () => {
      fireEvent.click(toggle());
    });
  };
  const labels = () => screen.getAllByRole('menuitem').map((i) => i.textContent);
  const pick = async (name) => {
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name }));
    });
  };

  test('one button names the entry and the menu is closed at first', async () => {
    await mount(props());
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(toggle()).toBeTruthy();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  test('a normal entry offers View, Flag and Move to Trash', async () => {
    await mount(props());
    await open();
    expect(labels()).toEqual(['View', 'Flag', 'Move to Trash']);
  });

  test('with showStar the menu can star and unstar the entry', async () => {
    const p = props({}, { showStar: true });
    await mount(p);
    await open();
    expect(labels()).toEqual(['View', 'Star', 'Flag', 'Move to Trash']);
    await pick('Star');
    expect(p.onMark).toHaveBeenCalledWith(7, 'star');

    const q = props({ starred: 1 }, { showStar: true });
    await mount(q);
    await open();
    await pick('Remove star');
    expect(q.onMark).toHaveBeenCalledWith(7, 'unstar');
  });

  test('a flagged entry offers Remove flag', async () => {
    await mount(props({ status: 'flagged' }));
    await open();
    expect(labels()).toEqual(['View', 'Remove flag', 'Move to Trash']);
  });

  test('an entry in the Trash offers Restore and Delete permanently', async () => {
    await mount(props({ status: 'trash' }));
    await open();
    expect(labels()).toEqual(['View', 'Flag', 'Restore', 'Delete permanently']);
  });

  test('a spam entry offers Not spam', async () => {
    await mount(props({ status: 'spam' }));
    await open();
    expect(labels()).toEqual(['View', 'Flag', 'Not spam', 'Move to Trash']);
  });

  test('hard delete replaces Move to Trash with Delete permanently', async () => {
    await mount(props({}, { hardDelete: true }));
    await open();
    expect(labels()).toEqual(['View', 'Flag', 'Delete permanently']);
  });

  test('each action calls its handler with its entry', async () => {
    const p = props();
    await mount(p);
    await open();
    await pick('View');
    expect(p.onView).toHaveBeenCalledWith(p.submission);

    await open();
    await pick('Flag');
    expect(p.onMark).toHaveBeenCalledWith(7, 'flagged');

    await open();
    await pick('Move to Trash');
    expect(p.onTrash).toHaveBeenCalledWith(7);
  });

  test('flagged entries send restore to remove the flag', async () => {
    const p = props({ status: 'flagged' });
    await mount(p);
    await open();
    await pick('Remove flag');
    expect(p.onMark).toHaveBeenCalledWith(7, 'restore');
  });

  test('Trash entries restore and delete through their handlers', async () => {
    const p = props({ status: 'trash' });
    await mount(p);
    await open();
    await pick('Restore');
    expect(p.onRestore).toHaveBeenCalledWith(7);
    await open();
    await pick('Delete permanently');
    expect(p.onDelete).toHaveBeenCalledWith(7);
  });

  test('choosing an action closes the menu', async () => {
    await mount(props());
    await open();
    await pick('Flag');
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  test('clicks on the button and on items do not open the row', async () => {
    const p = props();
    const rowClick = jest.fn();
    await mount(p, (el) => createElement('div', { onClick: rowClick }, el));
    await open();
    await pick('Flag');
    expect(p.onMark).toHaveBeenCalledWith(7, 'flagged');
    expect(rowClick).not.toHaveBeenCalled();
  });

  test('Escape closes the menu and focus returns to its button', async () => {
    await mount(props());
    // A click in a browser focuses the button; fireEvent does not.
    toggle().focus();
    await open();
    const first = screen.getAllByRole('menuitem')[0];
    await act(async () => {
      first.focus();
      fireEvent.keyDown(first, { key: 'Escape', code: 'Escape', keyCode: 27 });
    });
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(document.activeElement).toBe(toggle());
  });

  test('a busy menu shows the button as busy and does not open', async () => {
    await mount(props({}, { deleteBusy: true }));
    const button = toggle();
    expect(button.classList.contains('is-busy')).toBe(true);
    await open();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });

  test('a menu that is not busy is not marked busy', async () => {
    await mount(props());
    expect(toggle().classList.contains('is-busy')).toBe(false);
  });
});

describe('tooltipPosition', () => {
  const rect = { top: 100, bottom: 128, left: 200, width: 28 };
  test('centres above the button', () => {
    expect(tooltipPosition(rect, { width: 60, height: 24 }, { width: 1000 })).toEqual({ top: 70, left: 184 });
  });
  test('goes below when there is no room above, and stays inside the window', () => {
    const pos = tooltipPosition({ top: 2, bottom: 30, left: 4, width: 28 }, { width: 100, height: 24 }, { width: 300 });
    expect(pos.top).toBe(36);
    expect(pos.left).toBe(4);
    expect(tooltipPosition({ ...rect, left: 290 }, { width: 100, height: 24 }, { width: 300 }).left).toBe(196);
  });
});

describe('SubmissionRowActions Not spam (#131)', () => {
  const { createElement: h, render: r, unmountComponentAtNode: un } = require('@wordpress/element');
  const run = async (submission) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const onMark = jest.fn();
    await act(async () => {
      r(
        h(SubmissionRowActions, {
          submission: { id: 7, status: 'completed', starred: 0, is_read: 1, ...submission },
          hardDelete: false,
          onView: jest.fn(),
          onMark,
          onRestore: jest.fn(),
          onTrash: jest.fn(),
          onDelete: jest.fn(),
        }),
        host
      );
    });
    return { host, onMark, done: () => { un(host); host.remove(); } };
  };

  test('a spam row has Not spam, which sends restore', async () => {
    const { host, onMark, done } = await run({ status: 'spam' });
    await act(async () => { host.querySelector('button').click(); });
    const btn = screen.getByRole('menuitem', { name: 'Not spam' });
    await act(async () => { btn.click(); });
    expect(onMark).toHaveBeenCalledWith(7, 'restore');
    done();
  });

  test('other rows have no Not spam', async () => {
    const { host, done } = await run({ status: 'completed' });
    await act(async () => { host.querySelector('button').click(); });
    expect(screen.queryByRole('menuitem', { name: 'Not spam' })).toBeNull();
    expect(screen.getAllByRole('menuitem').length).toBeGreaterThan(0);
    done();
  });
});
