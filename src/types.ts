export type Book = {
  id: string;
  number: number;
  slug: string;
  title: string;
  season_label: string;
  blurb: string;
  page_count: number;
  cover: string;
  cover_thumb: string;
  pages: string[];
};

export type Catalog = {
  series: string;
  season: string;
  author: string;
  publisher: string;
  age_range: string;
  books: Book[];
};

export type Orientation = 'portrait' | 'landscape';

export type PageState = {
  index: number;
  orientation: Orientation;
};

export type FlipBookHandle = {
  flipNext: () => void;
  flipPrev: () => void;
  turnTo: (index: number) => void;
};
