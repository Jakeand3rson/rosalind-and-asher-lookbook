import { useEffect, useMemo, useRef, useState } from 'react';
import { asset, catalog, pageAlt } from '../books';
import { absoluteUrl, bookHref, shelfHref } from '../route';
import {
  canGoNext,
  canGoPrev,
  indicatorLabel,
  nextSpreadIndex,
  pagesInSpread,
  prevSpreadIndex,
} from '../spreads';
import type { Book, FlipBookHandle, PageState } from '../types';
import { CopyButton } from './CopyButton';
import { FlipBook } from './FlipBook';
import { Lightbox } from './Lightbox';

type ReaderProps = {
  book: Book;
};

export function Reader({ book }: ReaderProps) {
  const readerRef = useRef<HTMLElement>(null);
  const flipRef = useRef<FlipBookHandle>(null);
  const switcherRef = useRef<HTMLDivElement>(null);
  const pages = useMemo(() => book.pages.map((page) => asset(page)), [book]);
  const [seenBook, setSeenBook] = useState(book.id);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState<PageState>(() => ({
    index: 0,
    orientation: window.matchMedia('(max-width: 800px)').matches ? 'portrait' : 'landscape',
  }));
  const [scrubber, setScrubber] = useState(false);
  const [lightbox, setLightbox] = useState(false);
  const [menu, setMenu] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  if (seenBook !== book.id) {
    setSeenBook(book.id);
    setReady(false);
    setFailed(false);
    setLightbox(false);
    setMenu(false);
    setPage((current) => ({ index: 0, orientation: current.orientation }));
  }

  useEffect(() => {
    const media = window.matchMedia('(max-width: 800px)');
    const apply = () => {
      const orientation = media.matches ? 'portrait' : 'landscape';
      setPage((current) => (current.orientation === orientation ? current : { ...current, orientation }));
    };
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === readerRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onPointer = (event: PointerEvent) => {
      if (!switcherRef.current?.contains(event.target as Node)) setMenu(false);
    };
    window.addEventListener('pointerdown', onPointer);
    return () => window.removeEventListener('pointerdown', onPointer);
  }, [menu]);

  useEffect(() => {
    const node = document.querySelector<HTMLElement>(`[data-thumb="${page.index}"]`);
    node?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [page.index, scrubber]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('.scrubber, input, textarea')) return;
      if (event.key === 'Escape') {
        if (lightbox) {
          setLightbox(false);
          event.preventDefault();
        } else if (menu) {
          setMenu(false);
        }
        return;
      }
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      if (lightbox) {
        const destination =
          event.key === 'ArrowRight'
            ? nextSpreadIndex(page.index, page.orientation, book.page_count)
            : prevSpreadIndex(page.index, page.orientation, book.page_count);
        flipRef.current?.turnTo(destination);
        return;
      }
      if (event.key === 'ArrowRight') flipRef.current?.flipNext();
      else flipRef.current?.flipPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [book.page_count, lightbox, menu, page.index, page.orientation]);

  const label = indicatorLabel(page.index, page.orientation, book.page_count);
  const active = new Set(pagesInSpread(page.index, page.orientation, book.page_count));
  const zoomPages = [...active].map((index) => ({
    index,
    src: pages[index] ?? '',
    alt: pageAlt(book, index),
  }));

  async function toggleFullscreen() {
    const node = readerRef.current;
    if (!node) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await node.requestFullscreen();
    } catch {
      setFullscreen(false);
    }
  }

  return (
    <section className="reader" ref={readerRef}>
      <a className="skip" href="#stage">
        Skip to the book
      </a>
      <header className="reader-bar">
        <a className="btn" href={shelfHref()}>
          Shelf
        </a>
        <div className="reader-title">
          <span>Book {book.number}</span>
          <strong>{book.title}</strong>
        </div>
        <div className="reader-actions">
          <CopyButton url={absoluteUrl(bookHref(book.id))} className="copy-quiet" />
          <div className="switcher" ref={switcherRef}>
            <button
              type="button"
              className="btn"
              aria-expanded={menu}
              aria-controls="book-switcher"
              onClick={() => setMenu((open) => !open)}
            >
              Books
            </button>
            {menu ? (
              <div className="switcher-pop" id="book-switcher">
                <a href={shelfHref()}>Season 1 shelf</a>
                {catalog.books.map((item) => (
                  <a
                    key={item.id}
                    href={bookHref(item.id)}
                    aria-current={item.id === book.id ? 'page' : undefined}
                  >
                    <img src={asset(item.cover_thumb)} alt="" width={64} height={84} />
                    <span>
                      <small>Book {item.number}</small>
                      {item.title}
                    </span>
                  </a>
                ))}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            className="btn icon-btn"
            aria-label="Zoom"
            onClick={() => setLightbox(true)}
            disabled={!ready || failed}
          >
            <ZoomIcon />
            <span>Zoom</span>
          </button>
          <button
            type="button"
            className="btn icon-btn"
            aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
            onClick={() => void toggleFullscreen()}
          >
            <ScreenIcon />
            <span>{fullscreen ? 'Exit full screen' : 'Full screen'}</span>
          </button>
        </div>
      </header>

      <div className="stage" id="stage" aria-busy={!ready}>
        {failed ? (
          <p className="stage-message">
            This book could not open. Please return to the shelf and try again.
          </p>
        ) : (
          <FlipBook
            key={`${book.id}-${page.orientation}`}
            ref={flipRef}
            book={book}
            pages={pages}
            orientation={page.orientation}
            initialContent={page.index}
            onChange={setPage}
            onReady={() => setReady(true)}
            onError={() => setFailed(true)}
          />
        )}
        {!ready && !failed ? <p className="stage-loading">Opening the book</p> : null}
      </div>

      {scrubber ? (
        <div className="scrubber" role="listbox" aria-label="Pages">
          {pages.map((src, index) => {
            const current = active.has(index);
            return (
              <button
                key={src}
                type="button"
                role="option"
                data-thumb={index}
                aria-current={current ? 'true' : undefined}
                aria-selected={current}
                aria-label={index === 0 ? 'Cover' : `Page ${index}`}
                onClick={() => flipRef.current?.turnTo(index)}
              >
                <img src={src} alt="" draggable={false} />
                <span>{index === 0 ? 'C' : index}</span>
              </button>
            );
          })}
        </div>
      ) : null}

      <footer className="controls">
        <div className="pager">
          <button
            type="button"
            className="btn pager-btn"
            onClick={() => flipRef.current?.flipPrev()}
            disabled={!ready || !canGoPrev(page.index)}
          >
            Previous
          </button>
          <p className="indicator" aria-live="polite">
            {label}
          </p>
          <button
            type="button"
            className="btn pager-btn"
            onClick={() => flipRef.current?.flipNext()}
            disabled={!ready || !canGoNext(page.index, page.orientation, book.page_count)}
          >
            Next
          </button>
        </div>
        <div className="tool-row">
          <button type="button" className="btn" onClick={() => setScrubber((open) => !open)}>
            {scrubber ? 'Hide pages' : 'Pages'}
          </button>
          <p className="hint">
            <span className="hint-mouse">Drag a corner, tap the page, or press the arrow keys.</span>
            <span className="hint-touch">Swipe either way, or tap the page.</span>
          </p>
        </div>
      </footer>

      {lightbox ? (
        <Lightbox
          pages={zoomPages}
          index={page.index}
          orientation={page.orientation}
          total={book.page_count}
          onClose={() => setLightbox(false)}
        />
      ) : null}
    </section>
  );
}

function ZoomIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M15.2 15.2 20 20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ScreenIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M8 4H4v4M16 4h4v4M8 20H4v-4M16 20h4v-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
