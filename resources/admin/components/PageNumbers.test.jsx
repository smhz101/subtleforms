import { createRoot } from '@wordpress/element';
import { act } from 'react';
import PageNumbers, { pageItems } from './PageNumbers';

jest.mock('./PageNumbers.scss', () => ({}));
global.IS_REACT_ACT_ENVIRONMENT = true;

describe('pageItems', () => {
  test.each([
    [1, 1, 5, [1]],
    [2, 5, 5, [1, 2, 3, 4, 5]],
    [1, 12, 5, [1, 2, 3, 4, null, 12]],
    [3, 12, 5, [1, 2, 3, 4, null, 12]],
    [4, 12, 5, [1, null, 3, 4, 5, null, 12]],
    [6, 12, 5, [1, null, 5, 6, 7, null, 12]],
    [9, 12, 5, [1, null, 8, 9, 10, null, 12]],
    [10, 12, 5, [1, null, 9, 10, 11, 12]],
    [12, 12, 5, [1, null, 9, 10, 11, 12]],
    [1, 12, 3, [1, 2, null, 12]],
    [2, 12, 3, [1, 2, null, 12]],
    [6, 12, 3, [1, null, 6, null, 12]],
    [12, 12, 3, [1, null, 11, 12]],
  ])('page %i of %i, at most %i numbers', (page, total, max, expected) => {
    expect(pageItems(page, total, max)).toEqual(expected);
  });

  test('always holds the current page, never too many numbers and none twice', () => {
    for (const max of [3, 5]) {
      for (let total = 1; total <= 30; total++) {
        for (let page = 1; page <= total; page++) {
          const numbers = pageItems(page, total, max).filter((n) => n !== null);
          expect(numbers).toContain(page);
          expect(numbers).toContain(1);
          expect(numbers).toContain(total);
          expect(numbers.length).toBeLessThanOrEqual(max);
          expect([...new Set(numbers)].sort((a, b) => a - b)).toEqual(numbers);
        }
      }
    }
  });
});

describe('PageNumbers', () => {
  let host;
  let root;
  const draw = (props) => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root.render(<PageNumbers {...props} />));
  };
  const button = (name) => host.querySelector(`button[aria-label="${name}"]`);
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  test('opens the page that was clicked and marks the current one', () => {
    const onChange = jest.fn();
    draw({ page: 6, total: 12, onChange });
    expect(host.querySelector('nav').getAttribute('aria-label')).toBe('Pages');
    expect(button('Page 6').getAttribute('aria-current')).toBe('page');
    expect(host.querySelectorAll('[aria-current]')).toHaveLength(1);
    act(() => button('Page 12').click());
    act(() => button('Previous page').click());
    act(() => button('Next page').click());
    act(() => button('Page 6').click());
    expect(onChange.mock.calls).toEqual([[12], [5], [7]]);
  });

  test('the arrow at an end does nothing', () => {
    const onChange = jest.fn();
    draw({ page: 1, total: 3, onChange });
    expect(button('Previous page').getAttribute('aria-disabled')).toBe('true');
    act(() => button('Previous page').click());
    expect(onChange).not.toHaveBeenCalled();
  });

  test('one page shows nothing', () => {
    draw({ page: 1, total: 1 });
    expect(host.innerHTML).toBe('');
  });
});
