import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canGoNext,
  indicatorLabel,
  nextSpreadIndex,
  pagesInSpread,
  preloadPages,
  upcomingPages,
} from './spreads.ts';

test('desktop reading order opens the cover, then pairs every interior page', () => {
  const total = 33;
  const seen: number[][] = [];
  let index = 0;
  seen.push(pagesInSpread(index, 'landscape', total));
  let guard = 0;
  while (canGoNext(index, 'landscape', total)) {
    index = nextSpreadIndex(index, 'landscape', total);
    seen.push(pagesInSpread(index, 'landscape', total));
    guard += 1;
    assert.ok(guard < 40);
  }
  const expected: number[][] = [[0]];
  for (let page = 1; page < total; page += 2) expected.push([page, page + 1]);
  assert.deepEqual(seen, expected);
  assert.equal(indicatorLabel(0, 'landscape', total), 'Cover');
  assert.equal(indicatorLabel(1, 'landscape', total), 'Pages 2-3 of 33');
  assert.equal(indicatorLabel(31, 'landscape', total), 'Pages 32-33 of 33');
  assert.equal(canGoNext(31, 'landscape', total), false);
});

test('phone reading order visits every page on its own', () => {
  const total = 33;
  const seen: number[] = [];
  let index = 0;
  seen.push(index);
  while (canGoNext(index, 'portrait', total)) {
    index = nextSpreadIndex(index, 'portrait', total);
    seen.push(index);
  }
  assert.deepEqual(
    seen,
    Array.from({ length: total }, (_, page) => page),
  );
  assert.equal(indicatorLabel(0, 'portrait', total), 'Cover');
  assert.equal(indicatorLabel(4, 'portrait', total), 'Page 5 of 33');
});

test('the next two spreads are warmed ahead of the page that is open', () => {
  assert.deepEqual(upcomingPages(0, 'landscape', 33), [1, 2, 3, 4]);
  assert.deepEqual(upcomingPages(1, 'landscape', 33), [3, 4, 5, 6]);
  assert.deepEqual(preloadPages(0, 'landscape', 33), [0, 1, 2, 3, 4]);
  assert.deepEqual(upcomingPages(32, 'portrait', 33), []);
});
