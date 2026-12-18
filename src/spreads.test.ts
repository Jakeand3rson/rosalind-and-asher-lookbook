import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canGoNext,
  contentIndexFromEngine,
  contentSpreads,
  engineIndexFor,
  indicatorLabel,
  nextSpreadIndex,
  pagesInSpread,
  preloadPages,
  upcomingPages,
} from './spreads.ts';

test('desktop spreads put the title on the right and keep each story beat together', () => {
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
  assert.deepEqual(seen, contentSpreads('landscape', total));
  assert.equal(indicatorLabel(0, 'landscape', total), 'Cover');
  assert.equal(indicatorLabel(1, 'landscape', total), 'Page 1');
  assert.equal(indicatorLabel(2, 'landscape', total), 'Pages 2-3');
  assert.equal(indicatorLabel(4, 'landscape', total), 'Pages 4-5');
  assert.equal(indicatorLabel(5, 'landscape', total), 'Pages 4-5');
  assert.equal(indicatorLabel(30, 'landscape', total), 'Pages 30-31');
  assert.equal(indicatorLabel(32, 'landscape', total), 'Page 32');
  assert.equal(canGoNext(30, 'landscape', total), true);
  assert.equal(canGoNext(32, 'landscape', total), false);
  assert.equal(nextSpreadIndex(0, 'landscape', total), 1);
  assert.equal(nextSpreadIndex(1, 'landscape', total), 2);
  assert.equal(engineIndexFor(0, 'landscape'), 0);
  assert.equal(engineIndexFor(1, 'landscape'), 2);
  assert.equal(engineIndexFor(4, 'landscape'), 5);
  assert.equal(engineIndexFor(32, 'landscape'), 33);
  assert.equal(contentIndexFromEngine(1, 'landscape', total), 1);
  assert.equal(contentIndexFromEngine(5, 'landscape', total), 4);
  assert.equal(contentIndexFromEngine(34, 'landscape', total), 32);
});

test('phone reading order skips the blank endpapers', () => {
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
  assert.equal(indicatorLabel(1, 'portrait', total), 'Page 1');
  assert.equal(indicatorLabel(4, 'portrait', total), 'Page 4');
  assert.equal(indicatorLabel(32, 'portrait', total), 'Page 32');
  assert.equal(engineIndexFor(4, 'portrait'), 4);
});

test('the next two spreads are warmed ahead of the page that is open', () => {
  assert.deepEqual(upcomingPages(0, 'landscape', 33), [1, 2, 3]);
  assert.deepEqual(upcomingPages(1, 'landscape', 33), [2, 3, 4, 5]);
  assert.deepEqual(preloadPages(0, 'landscape', 33), [0, 1, 2, 3]);
  assert.deepEqual(upcomingPages(32, 'portrait', 33), []);
});
