import raw from '../public/books/manifest.json';
import type { Book, Catalog } from './types';

export const catalog = raw as Catalog;

export function bookById(id: string): Book | undefined {
  return catalog.books.find((book) => book.id === id);
}

export function asset(relativePath: string): string {
  const base = import.meta.env.BASE_URL;
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}books/${relativePath}`;
}

export function pageAlt(book: Book, index: number): string {
  if (index === 0) return `Cover of ${book.title}`;
  return `Page ${index + 1} of ${book.title}`;
}
