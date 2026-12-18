import { Component, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import HTMLFlipBook, {
  type BookSnapshot,
  type FlipBookHandle as EngineHandle,
} from '@gullabs/react-flipbook';
import { pageAlt } from '../books';
import { contentIndexFromEngine, engineIndexFor, preloadPages, upcomingPages } from '../spreads';
import type { Book, FlipBookHandle, Orientation, PageState } from '../types';

type FlipBookProps = {
  book: Book;
  pages: string[];
  orientation: Orientation;
  initialContent: number;
  ref?: Ref<FlipBookHandle>;
  onChange: (state: PageState) => void;
  onReady: () => void;
  onError: () => void;
};

const PAGE_WIDTH = 647;
const PAGE_HEIGHT = 844;
const PAPER = '#FBF7F0';

export function FlipBook(props: FlipBookProps) {
  return (
    <BookBoundary onError={props.onError}>
      <BookView {...props} />
    </BookBoundary>
  );
}

function BookView({ book, pages, orientation, initialContent, ref, onChange, onReady }: FlipBookProps) {
  const engineRef = useRef<EngineHandle>(null);
  const [openingPage] = useState(() => engineIndexFor(initialContent, orientation));
  const onChangeRef = useRef(onChange);
  const onReadyRef = useRef(onReady);
  const opened = useRef(false);
  const alive = useRef(true);
  const mountRef = useRef<HTMLDivElement>(null);
  const [booting, setBooting] = useState(true);
  const [frame, setFrame] = useState({ width: 0, height: 0 });

  useEffect(() => {
    onChangeRef.current = onChange;
    onReadyRef.current = onReady;
  });

  useLayoutEffect(() => {
    const node = mountRef.current;
    if (!node) return;
    const apply = () => {
      const rect = node.getBoundingClientRect();
      const next = fitBook(rect.width, rect.height, orientation);
      setFrame((prev) => (prev.width === next.width && prev.height === next.height ? prev : next));
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [orientation]);

  useImperativeHandle(
    ref,
    () => ({
      flipNext() {
        const engine = engineRef.current?.pageFlip();
        if (!engine || engine.isAnimating()) return;
        tunePaperback(engine, orientation === 'landscape');
        engineRef.current?.flipNext('bottom');
      },
      flipPrev() {
        const engine = engineRef.current?.pageFlip();
        if (!engine || engine.isAnimating()) return;
        tunePaperback(engine, orientation === 'landscape');
        engineRef.current?.flipPrev('bottom');
      },
      turnTo(index: number) {
        const engine = engineRef.current?.pageFlip();
        if (!engine?.isReady()) return;
        tunePaperback(engine, orientation === 'landscape');
        const wanted = preloadPages(index, orientation, pages.length)
          .map((page) => pages[page])
          .filter((src): src is string => Boolean(src));
        const target = engineIndexFor(index, orientation);
        void warm(wanted, 700).finally(() => {
          engineRef.current?.turnToPage(target);
        });
      },
    }),
    [orientation, pages],
  );

  const leaves = useMemo(() => {
    const sheets = pages.map((src, index) => (
      <div className="sheet" key={`${book.id}-${index}`} data-density={index === 0 ? 'hard' : 'soft'}>
        <div className="page-face">
          <img
            src={src}
            alt={pageAlt(book, index)}
            width={1294}
            height={1688}
            draggable={false}
            decoding="async"
            fetchPriority={index < 5 ? 'high' : 'low'}
          />
        </div>
      </div>
    ));
    if (orientation === 'portrait') return sheets;
    const [cover, ...story] = sheets;
    const endpaper = (side: 'front' | 'back') => (
      <div className="sheet" key={`${book.id}-end-${side}`} data-density="soft" aria-hidden="true" data-endpaper={side}>
        <div className="page-face" />
      </div>
    );
    return [cover, endpaper('front'), ...story, endpaper('back')];
  }, [book, orientation, pages]);

  const publish = (snapshot: BookSnapshot) => {
    const engine = engineRef.current?.pageFlip();
    if (engine) tunePaperback(engine, orientation === 'landscape');
    const content = contentIndexFromEngine(snapshot.page, orientation, pages.length);
    onChangeRef.current({ index: content, orientation });
    const ahead = upcomingPages(content, orientation, pages.length)
      .map((page) => pages[page])
      .filter((src): src is string => Boolean(src));
    publishPreloads(ahead);
    void warm(ahead, 0);
  };

  const reveal = () => {
    if (!alive.current || opened.current) return;
    opened.current = true;
    setBooting(false);
    onReadyRef.current();
  };

  useEffect(() => {
    alive.current = true;
    const failsafe = window.setTimeout(reveal, 3500);
    return () => {
      alive.current = false;
      window.clearTimeout(failsafe);
      document.querySelectorAll('link[data-book-preload]').forEach((node) => node.remove());
    };
  }, []);

  const frameStyle = {
    '--book-w': `${frame.width}px`,
    '--book-h': `${frame.height}px`,
  } as CSSProperties;

  return (
    <div className="flip-mount" ref={mountRef}>
    {frame.width > 0 ? (
    <HTMLFlipBook
      ref={engineRef}
      className={booting ? 'flip-host is-booting' : 'flip-host'}
      style={frameStyle}
      aria-label={book.title}
      initialPage={openingPage}
      width={PAGE_WIDTH}
      height={PAGE_HEIGHT}
      sizing="responsive"
      minWidth={400}
      maxWidth={740}
      minHeight={220}
      maxHeight={1100}
      usePortrait
      hardCovers
      autoSize={false}
      drawShadow
      maxShadowOpacity={0.4}
      flippingTime={1000}
      allowTouchScroll={false}
      swipeDistance={30}
      flipOnClick="anywhere"
      foldCornerOnHover
      respectInteractiveContent
      respectReducedMotion
      pageBackground={PAPER}
      startZIndex={4}
      controls="none"
      useKeyboard={false}
      liveRegion={false}
      lazyRadius={4}
      onLoaded={(snapshot) => {
        publish(snapshot);
        const content = contentIndexFromEngine(snapshot.page, orientation, pages.length);
        const first = preloadPages(content, orientation, pages.length)
          .map((page) => pages[page])
          .filter((src): src is string => Boolean(src));
        void warm(first, 1800).finally(reveal);
      }}
      onPageChange={publish}
      onChangeOrientation={(info) => {
        const engine = engineRef.current?.pageFlip();
        if (!engine?.isReady()) return;
        publish({
          page: engine.getCurrentPageIndex(),
          pageCount: engine.getPageCount(),
          orientation: info.orientation,
          visiblePages: engine.getVisiblePages(),
        });
      }}
    >
      {leaves}
    </HTMLFlipBook>
    ) : null}
    </div>
  );
}

class BookBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

/**
 * hardCovers keeps the front cover alone, then also parks the final leaf
 * alone. The inside-back endpaper has to share a spread with the map, so
 * join those two singles back into one pair and let that endpaper stay soft.
 */
function tunePaperback(engine: object, landscape: boolean) {
  const book = engine as Tuneable;
  const collection = book.pages;
  const leaves = collection?.pages;
  if (!leaves || leaves.length < 2) return;
  leaves[leaves.length - 1]?.setDensity?.('soft');
  const spreads = collection?.landscapeSpread;
  if (!landscape || !spreads || spreads.length < 2) return;
  const tail = spreads[spreads.length - 1];
  const before = spreads[spreads.length - 2];
  if (tail?.length !== 1 || before?.length !== 1 || tail[0] !== leaves.length - 1) return;
  const left = before[0] ?? 0;
  spreads.splice(spreads.length - 2, 2, [left, tail[0]]);
  const current = book.getCurrentPageIndex?.() ?? 0;
  if (current === left || current === tail[0]) book.turnToPage?.(left);
}

type Tuneable = {
  getCurrentPageIndex?: () => number;
  turnToPage?: (index: number) => void;
  pages?: PaperbackCollection;
};

type PaperbackCollection = {
  landscapeSpread?: number[][];
  pages?: Array<{ setDensity?: (density: 'soft' | 'hard') => void }>;
};

function fitBook(width: number, height: number, orientation: Orientation) {
  if (width < 40 || height < 40) return { width: 0, height: 0 };
  const availW = Math.max(0, width - 16);
  const availH = Math.max(0, height - 16);
  const portrait = orientation === 'portrait';
  const pageRatio = PAGE_HEIGHT / PAGE_WIDTH;
  let pageW = portrait ? Math.min(availW, 799) : availW / 2;
  let pageH = pageW * pageRatio;
  if (pageH > availH) {
    pageH = availH;
    pageW = pageH / pageRatio;
  }
  if (pageW > 740) {
    pageW = 740;
    pageH = pageW * pageRatio;
  }
  if (portrait) pageW = Math.min(pageW, 799);
  else if (pageW * 2 < 800 && availW >= 800 && 400 * pageRatio <= availH) {
    pageW = 400;
    pageH = 400 * pageRatio;
  }
  return {
    width: Math.max(1, Math.floor(portrait ? pageW : pageW * 2)),
    height: Math.max(1, Math.floor(pageH)),
  };
}

function publishPreloads(urls: string[]) {
  document.querySelectorAll('link[data-book-preload]').forEach((node) => node.remove());
  for (const href of urls) {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = href;
    link.dataset.bookPreload = 'true';
    document.head.appendChild(link);
  }
}

function warm(urls: string[], limitMs: number) {
  const job = Promise.all(
    urls.map((url) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      if (typeof img.decode === 'function') return img.decode().catch(() => undefined);
      return Promise.resolve();
    }),
  );
  if (limitMs <= 0) return job.then(() => undefined);
  return Promise.race([job.then(() => undefined), new Promise<void>((resolve) => window.setTimeout(resolve, limitMs))]);
}
