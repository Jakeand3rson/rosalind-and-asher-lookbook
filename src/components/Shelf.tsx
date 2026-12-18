import { asset, catalog } from '../books';
import { absoluteUrl, bookHref, shelfHref } from '../route';
import type { Book } from '../types';
import { CopyButton } from './CopyButton';

type ShelfProps = {
  notice?: boolean;
};

export function Shelf({ notice = false }: ShelfProps) {
  return (
    <div className="shelf-page">
      <header className="mast">
        <div className="mast-tools">
          <p className="brand">
            <MouseMark />
            <span>{catalog.publisher}</span>
          </p>
          <CopyButton url={absoluteUrl(shelfHref())} />
        </div>
        <div className="mast-head">
          <h1>{catalog.series}</h1>
          <p className="subtitle">{catalog.season} Lookbook</p>
          <p className="byline">
            <span>By {catalog.author}</span>
            <span className="age">{catalog.age_range}</span>
          </p>
          <Ornament />
          <p className="welcome">
            Welcome, friends and family. Five picture books from Season 1 are gathered here for you
            to open and read together.
          </p>
        </div>
      </header>

      {notice ? (
        <p className="notice" role="status">
          That link does not open a Season 1 book. The shelf is here whenever you are ready.
        </p>
      ) : null}

      <main className="shelf" aria-label="Season 1 books">
        {catalog.books.map((book) => (
          <Volume key={book.id} book={book} />
        ))}
      </main>

      <footer className="colophon">
        <p>Written by {catalog.author}</p>
        <p>Published by {catalog.publisher}</p>
      </footer>
    </div>
  );
}

function Volume({ book }: { book: Book }) {
  const href = bookHref(book.id);
  return (
    <article className="volume">
      <a className="volume-link" href={href}>
        <span className="cover">
          <img
            src={asset(book.cover_thumb)}
            width={640}
            height={834}
            alt=""
            draggable={false}
            decoding="async"
            fetchPriority={book.number <= 2 ? 'high' : 'auto'}
          />
        </span>
        <p className="kicker">{book.season_label}</p>
        <h2>{book.title}</h2>
        <span className="open-label">Open Book</span>
      </a>
      <p className="blurb">{book.blurb}</p>
      <CopyButton url={absoluteUrl(href)} className="copy-quiet" />
    </article>
  );
}

function Ornament() {
  return (
    <div className="ornament" aria-hidden="true">
      <span />
      <svg viewBox="0 0 16 16" width="12" height="12">
        <path
          d="M8 1.2 9.5 6.5 14.8 8 9.5 9.5 8 14.8 6.5 9.5 1.2 8 6.5 6.5Z"
          fill="#C6A15A"
        />
      </svg>
      <span />
    </div>
  );
}

function MouseMark() {
  return (
    <svg className="mouse" viewBox="0 0 32 32" width="22" height="22" aria-hidden="true">
      <ellipse cx="16" cy="19.2" rx="7.2" ry="5.8" fill="#3E5348" />
      <circle cx="11.2" cy="11.4" r="3.3" fill="#3E5348" />
      <circle cx="20.8" cy="11.4" r="3.3" fill="#3E5348" />
      <circle cx="14" cy="18.4" r="0.85" fill="#FBF7F0" />
      <circle cx="18.3" cy="18.4" r="0.85" fill="#FBF7F0" />
    </svg>
  );
}
