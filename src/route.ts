export type Route =
  | { name: 'shelf' }
  | { name: 'book'; id: string }
  | { name: 'missing' };

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '').trim();
  if (raw === '' || raw === '/') return { name: 'shelf' };
  const match = raw.match(/^\/?(book-[1-5])\/?$/);
  if (match?.[1]) return { name: 'book', id: match[1] };
  return { name: 'missing' };
}

export function shelfHref(): string {
  return '#/';
}

export function bookHref(id: string): string {
  return `#/${id}`;
}

export function absoluteUrl(hash: string): string {
  const url = new URL(window.location.href);
  url.hash = hash.startsWith('#') ? hash : `#${hash}`;
  return url.toString();
}
