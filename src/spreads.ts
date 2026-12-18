import type { Orientation } from './types';

/** Left page of the spread that contains this page index. Cover and portrait stay on one page. */
export function spreadStart(index: number, orientation: Orientation): number {
  if (orientation === 'portrait' || index <= 0) return Math.max(0, index);
  return index % 2 === 0 ? index - 1 : index;
}

export function pagesInSpread(index: number, orientation: Orientation, total: number): number[] {
  const safe = Math.min(Math.max(index, 0), Math.max(total - 1, 0));
  if (orientation === 'portrait' || safe <= 0) return [safe];
  const start = spreadStart(safe, orientation);
  if (start + 1 < total) return [start, start + 1];
  return [start];
}

export function indicatorLabel(index: number, orientation: Orientation, total: number): string {
  const pages = pagesInSpread(index, orientation, total);
  const first = pages[0] ?? 0;
  if (first === 0 && pages.length === 1) return 'Cover';
  if (pages.length === 1) return `Page ${first + 1} of ${total}`;
  const second = pages[1] ?? first;
  return `Pages ${first + 1}-${second + 1} of ${total}`;
}

export function canGoNext(index: number, orientation: Orientation, total: number): boolean {
  const pages = pagesInSpread(index, orientation, total);
  const last = pages[pages.length - 1] ?? 0;
  return last < total - 1;
}

export function canGoPrev(index: number): boolean {
  return index > 0;
}

export function nextSpreadIndex(index: number, orientation: Orientation, total: number): number {
  if (!canGoNext(index, orientation, total)) return index;
  if (orientation === 'portrait') return Math.min(total - 1, index + 1);
  if (index <= 0) return 1;
  const start = spreadStart(index, orientation);
  return Math.min(total - 1, start + 2);
}

export function prevSpreadIndex(index: number, orientation: Orientation): number {
  if (index <= 0) return 0;
  if (orientation === 'portrait') return index - 1;
  const start = spreadStart(index, orientation);
  if (start <= 1) return 0;
  return start - 2;
}

/** Current spread, the previous spread, and the next two spreads. */
export function preloadPages(index: number, orientation: Orientation, total: number): number[] {
  const keep = new Set<number>();
  const add = (page: number) => {
    if (page >= 0 && page < total) keep.add(page);
  };
  for (const page of pagesInSpread(index, orientation, total)) add(page);
  if (orientation === 'portrait') {
    add(index - 1);
    add(index + 1);
    add(index + 2);
    return [...keep];
  }
  if (index <= 0) {
    [0, 1, 2, 3, 4].forEach(add);
    return [...keep];
  }
  const start = spreadStart(index, orientation);
  for (let delta = -2; delta <= 5; delta += 1) add(start + delta);
  return [...keep];
}

/** The next two spreads only, not counting the pages already open. */
export function upcomingPages(index: number, orientation: Orientation, total: number): number[] {
  if (orientation === 'portrait') {
    return [index + 1, index + 2].filter((page) => page >= 0 && page < total);
  }
  if (index <= 0) return [1, 2, 3, 4].filter((page) => page < total);
  const start = spreadStart(index, orientation);
  return [start + 2, start + 3, start + 4, start + 5].filter((page) => page >= 0 && page < total);
}
