import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { pageAlt } from '../books';
import { canGoNext, canGoPrev, preloadPages, upcomingPages } from '../spreads';
import type { Book, FlipBookHandle, PageState } from '../types';
import { PageFlip } from '../vendor/page-flip.js';

type FlipBookProps = {
  book: Book;
  pages: string[];
  ref?: Ref<FlipBookHandle>;
  onChange: (state: PageState) => void;
  onReady: () => void;
  onError: () => void;
};

const PAGE_RATIO_WIDTH = 647;
const PAGE_RATIO_HEIGHT = 844;

export function FlipBook({ book, pages, ref, onChange, onReady, onError }: FlipBookProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const onChangeRef = useRef(onChange);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const pfRef = useRef<PageFlip | null>(null);
  const imgRef = useRef<HTMLImageElement[]>([]);

  useEffect(() => {
    onChangeRef.current = onChange;
    onReadyRef.current = onReady;
    onErrorRef.current = onError;
  });

  useImperativeHandle(
    ref,
    () => ({
      flipNext() {
        const pf = pfRef.current;
        const total = imgRef.current.length;
        if (!pf || total === 0 || pf.getState() === 'flipping') return;
        if (!canGoNext(pf.getCurrentPageIndex(), pf.getOrientation(), total)) return;
        pf.flipNext('bottom');
      },
      flipPrev() {
        const pf = pfRef.current;
        if (!pf || pf.getState() === 'flipping') return;
        if (!canGoPrev(pf.getCurrentPageIndex())) return;
        pf.flipPrev('bottom');
      },
      turnTo(index: number) {
        const pf = pfRef.current;
        const imgs = imgRef.current;
        if (!pf || imgs.length === 0) return;
        const orientation = pf.getOrientation();
        const wanted = preloadPages(index, orientation, imgs.length)
          .map((page) => imgs[page])
          .filter((img): img is HTMLImageElement => Boolean(img));
        void warm(wanted, 700).finally(() => {
          if (pfRef.current === pf) pf.turnToPage(index);
        });
      },
    }),
    [],
  );

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let stopped = false;
    let failsafe = 0;
    const host = document.createElement('div');
    host.className = 'flip-host is-booting is-resting';
    mount.appendChild(host);

    const sheets: HTMLDivElement[] = [];
    const imgs: HTMLImageElement[] = [];
    pages.forEach((src, index) => {
      const sheet = document.createElement('div');
      sheet.className = 'sheet';
      if (index === 0) sheet.dataset.density = 'hard';
      const img = document.createElement('img');
      img.src = src;
      img.alt = pageAlt(book, index);
      img.width = 1294;
      img.height = 1688;
      img.draggable = false;
      img.decoding = 'async';
      if (index < 5) img.fetchPriority = 'high';
      else img.fetchPriority = 'low';
      sheet.appendChild(img);
      host.appendChild(sheet);
      sheets.push(sheet);
      imgs.push(img);
    });
    imgRef.current = imgs;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let pf: PageFlip;
    const frame = (state = pf.getState()) => {
      const index = pf.getCurrentPageIndex();
      const orientation = pf.getOrientation();
      const centered = !reduce && orientation === 'landscape' && index === 0 && state !== 'flipping';
      host.classList.toggle('is-resting', state === 'read' || state === 'fold_corner');
      host.classList.toggle('is-cover', orientation === 'landscape' && index === 0);
      host.classList.toggle('is-spread', orientation === 'landscape' && index > 0);
      host.classList.toggle('is-single', orientation === 'portrait');
      host.classList.toggle('is-centered', centered);
      placeShadow(host, pf, centered);
    };
    try {
      pf = new PageFlip(host, {
        width: PAGE_RATIO_WIDTH,
        height: PAGE_RATIO_HEIGHT,
        size: 'stretch',
        minWidth: 480,
        maxWidth: 740,
        minHeight: 220,
        maxHeight: 1100,
        drawShadow: true,
        flippingTime: reduce ? 240 : 820,
        usePortrait: true,
        autoSize: false,
        maxShadowOpacity: 0.42,
        showCover: true,
        mobileScrollSupport: false,
        swipeDistance: 36,
        clickEventForward: true,
        useMouseEvents: true,
        showPageCorners: !reduce,
        disableFlipByClick: false,
        startZIndex: 4,
        startPage: 0,
      });
    } catch {
      onErrorRef.current();
      host.remove();
      return;
    }

    pfRef.current = pf;

    let lastKey = '';
    const sync = () => {
      if (stopped) return;
      frame();
      const index = pf.getCurrentPageIndex();
      const orientation = pf.getOrientation();
      const key = `${orientation}:${index}`;
      if (key === lastKey) return;
      lastKey = key;
      onChangeRef.current({ index, orientation });
      publishPreloads(imgs, upcomingPages(index, orientation, imgs.length));
      for (const page of preloadPages(index, orientation, imgs.length)) {
        const img = imgs[page];
        if (img) img.fetchPriority = 'high';
      }
    };

    pf.on('flip', sync);
    pf.on('changeOrientation', sync);
    pf.on('changeState', (event) => {
      // The library emits the next state before getState() updates.
      if (!stopped) frame(event.data);
    });
    pf.on('init', () => {
      sync();
      const orientation = pf.getOrientation();
      const first = preloadPages(pf.getCurrentPageIndex(), orientation, imgs.length)
        .map((page) => imgs[page])
        .filter((img): img is HTMLImageElement => Boolean(img));
      void warm(first, 2500).finally(() => {
        if (stopped) return;
        host.classList.remove('is-booting');
        onReadyRef.current();
      });
    });

    try {
      // 33 pages with showCover: the cover stands alone, then p02|p03 through p32|p33.
      pf.loadFromHTML(sheets);
    } catch {
      onErrorRef.current();
      try {
        pf.destroy();
      } catch {
        host.remove();
      }
      pfRef.current = null;
      return;
    }

    const mountBook = () => {
      if (stopped || !pfRef.current) return;
      if (mount.clientWidth < 40 || mount.clientHeight < 40) return;
      pf.update();
      sync();
    };

    const observer = new ResizeObserver(() => {
      mountBook();
    });
    observer.observe(mount);
    mountBook();

    let tap: { x: number; y: number; t: number } | null = null;
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      if (!touch || !host.contains(event.target as Node)) {
        tap = null;
        return;
      }
      tap = { x: touch.clientX, y: touch.clientY, t: Date.now() };
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!tap || !pfRef.current) return;
      const touch = event.changedTouches[0];
      const dx = touch ? touch.clientX - tap.x : 99;
      const dy = touch ? touch.clientY - tap.y : 99;
      const elapsed = Date.now() - tap.t;
      const x = tap.x;
      tap = null;
      // A short press is a tap. A slide past this distance is the engine's own swipe.
      if (elapsed > 400 || Math.abs(dx) > 36 || Math.abs(dy) > 36) return;
      const book = pfRef.current;
      if (book.getState() !== 'read') return;
      const rect = host.getBoundingClientRect();
      const total = imgs.length;
      const index = book.getCurrentPageIndex();
      if (x < rect.left + rect.width / 2) {
        if (canGoPrev(index)) book.flipPrev('bottom');
      } else if (canGoNext(index, book.getOrientation(), total)) {
        book.flipNext('bottom');
      }
    };
    host.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd);

    failsafe = window.setTimeout(() => {
      if (stopped) return;
      host.classList.remove('is-booting');
      onReadyRef.current();
    }, 3500);

    return () => {
      stopped = true;
      window.clearTimeout(failsafe);
      observer.disconnect();
      host.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      document.querySelectorAll('link[data-book-preload]').forEach((node) => node.remove());
      imgRef.current = [];
      try {
        pf.destroy();
      } catch {
        host.remove();
      }
      pfRef.current = null;
    };
  }, [book, pages]);

  return <div className="flip-mount" ref={mountRef} />;
}

function placeShadow(host: HTMLElement, pf: PageFlip, updateShift: boolean) {
  const rect = pf.getBoundsRect();
  if (!rect || rect.height < 20 || rect.pageWidth < 20) return;
  const orientation = pf.getOrientation();
  const index = pf.getCurrentPageIndex();
  const single = orientation === 'portrait' || index === 0;
  const x = single ? rect.left + rect.pageWidth : rect.left;
  const width = single ? rect.pageWidth : rect.width;
  host.style.setProperty('--page-x', `${x}px`);
  host.style.setProperty('--page-y', `${rect.top}px`);
  host.style.setProperty('--page-w', `${width}px`);
  host.style.setProperty('--page-h', `${rect.height}px`);
  if (updateShift) {
    const shift = host.clientWidth / 2 - (x + width / 2);
    host.style.setProperty('--cover-shift', `${Math.round(shift)}px`);
  }
}

function publishPreloads(imgs: HTMLImageElement[], indexes: number[]) {
  document.querySelectorAll('link[data-book-preload]').forEach((node) => node.remove());
  for (const index of indexes) {
    const img = imgs[index];
    if (!img) continue;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = img.src;
    link.dataset.bookPreload = 'true';
    document.head.appendChild(link);
  }
}

function warm(imgs: HTMLImageElement[], limitMs: number) {
  const job = Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      if (typeof img.decode === 'function') return img.decode().catch(() => undefined);
      return Promise.resolve();
    }),
  );
  return Promise.race([job, new Promise<void>((resolve) => window.setTimeout(resolve, limitMs))]);
}
