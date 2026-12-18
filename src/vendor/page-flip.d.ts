export type BookOrientation = 'portrait' | 'landscape';
export type FlipState = 'user_fold' | 'fold_corner' | 'flipping' | 'read';

export type BookRect = {
  left: number;
  top: number;
  width: number;
  height: number;
  pageWidth: number;
};

export class PageFlip {
  constructor(element: HTMLElement, settings: Record<string, string | number | boolean>);
  loadFromHTML(items: HTMLElement[]): void;
  update(): void;
  destroy(): void;
  flipNext(corner?: 'top' | 'bottom'): void;
  flipPrev(corner?: 'top' | 'bottom'): void;
  turnToPage(page: number): void;
  getCurrentPageIndex(): number;
  getOrientation(): BookOrientation;
  getBoundsRect(): BookRect;
  getState(): FlipState;
  on(event: 'flip', handler: (event: { data: number }) => void): this;
  on(event: 'changeState', handler: (event: { data: FlipState }) => void): this;
  on(event: 'changeOrientation', handler: (event: { data: BookOrientation }) => void): this;
  on(event: 'init', handler: (event: { data: { page: number; mode: BookOrientation } }) => void): this;
}
