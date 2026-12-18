import { useEffect, useState } from 'react';
import { asset, bookById, catalog } from './books';
import { Reader } from './components/Reader';
import { Shelf } from './components/Shelf';
import { parseRoute, type Route } from './route';

export default function App() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));

  useEffect(() => {
    const sync = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const book = route.name === 'book' ? bookById(route.id) : undefined;

  useEffect(() => {
    const title = book
      ? `${book.title}, Season 1 Lookbook`
      : `${catalog.series}, Season 1 Lookbook`;
    const description = book
      ? book.blurb
      : `Five picture books from Season 1, written by ${catalog.author} and published by ${catalog.publisher}.`;
    document.title = title;
    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    const imagePath = book ? asset(book.cover_thumb) : asset('book-1/cover_thumb.webp');
    setMeta('property', 'og:image', new URL(imagePath, window.location.href).toString());
  }, [book]);

  if (book) return <Reader book={book} />;
  return <Shelf notice={route.name === 'missing'} />;
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  const selector = `meta[${attr}="${key}"]`;
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attr, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}
