import type { Orientation } from './types';

/**
 * Content pages are numbered the way the printed book is.
 * Index 0 is the front cover. Index 1 is book page 1 (the title page),
 * and the last index is the world map.
 *
 * On a desktop spread the cover stands alone. A blank inside-front
 * endpaper then sits to the left of page 1, interior pages pair as
 * 2-3, 4-5, and so on, and a blank inside-back endpaper sits to the
 * right of the map. Portrait shows the cover and the numbered pages
 * only, with no blank endpapers.
 */
export function contentSpreads(orientation: Orientation, total: number): number[][] {
  if (total <= 0) return [];
  if (orientation === 'portrait') {
    return Array.from({ length: total }, (_, page) => [page]);
  }
  const spreads: number[][] = [[0]];
  if (total === 1) return spreads;
  spreads.push([1]);
  for (let page = 2; page < total; page += 2) {
    spreads.push(page + 1 < total ? [page, page + 1] : [page]);
  }
  return spreads;
}

function allSpreads(orientation: Orientation, total: number): number[][] {
  return contentSpreads(orientation, total);
}

export function pagesInSpread(index: number, orientation: Orientation, total: number): number[] {
  const safe = Math.min(Math.max(index, 0), Math.max(total - 1, 0));
  const spreads = allSpreads(orientation, total);
  return spreads.find((spread) => spread.includes(safe)) ?? [safe];
}

export function indicatorLabel(index: number, orientation: Orientation, total: number): string {
  const pages = pagesInSpread(index, orientation, total).filter((page) => page > 0);
  if (pages.length === 0) return 'Cover';
  if (pages.length === 1) return `Page ${pages[0]}`;
  return `Pages ${pages[0]}-${pages[1]}`;
}

export function canGoNext(index: number, orientation: Orientation, total: number): boolean {
  const spreads = allSpreads(orientation, total);
  const current = spreads.findIndex((spread) => spread.includes(index));
  return current >= 0 && current < spreads.length - 1;
}

export function canGoPrev(index: number): boolean {
  return index > 0;
}

export function nextSpreadIndex(index: number, orientation: Orientation, total: number): number {
  const spreads = allSpreads(orientation, total);
  const current = spreads.findIndex((spread) => spread.includes(index));
  const next = spreads[current + 1];
  return next?.[0] ?? index;
}

export function prevSpreadIndex(index: number, orientation: Orientation, total: number): number {
  if (index <= 0) return 0;
  const spreads = allSpreads(orientation, total);
  const found = spreads.findIndex((spread) => spread.includes(index));
  const prev = spreads[found - 1];
  return prev?.[0] ?? 0;
}

/** Current spread, the previous spread, and the next two spreads. */
export function preloadPages(index: number, orientation: Orientation, total: number): number[] {
  const spreads = allSpreads(orientation, total);
  const current = Math.max(0, spreads.findIndex((spread) => spread.includes(index)));
  const keep = new Set<number>();
  for (let cursor = current - 1; cursor <= current + 2; cursor += 1) {
    for (const page of spreads[cursor] ?? []) keep.add(page);
  }
  return [...keep];
}

/** The next two spreads only, not counting the pages already open. */
export function upcomingPages(index: number, orientation: Orientation, total: number): number[] {
  const open = new Set(pagesInSpread(index, orientation, total));
  return preloadPages(index, orientation, total).filter((page) => !open.has(page) && page > index);
}

/**
 * Leaf index inside the flip engine.
 * Landscape inserts one endpaper after the cover and one after the map,
 * so book page N lives at engine index N + 1.
 */
export function engineIndexFor(contentIndex: number, orientation: Orientation): number {
  const safe = Math.max(0, contentIndex);
  if (orientation === 'portrait' || safe === 0) return safe;
  return safe + 1;
}

/** Map an engine leaf, including an endpaper, back to the printed page it belongs with. */
export function contentIndexFromEngine(engineIndex: number, orientation: Orientation, total: number): number {
  const last = Math.max(total - 1, 0);
  if (orientation === 'portrait') return Math.min(Math.max(engineIndex, 0), last);
  if (engineIndex <= 1) return Math.min(engineIndex, last);
  return Math.min(Math.max(engineIndex - 1, 0), last);
}
