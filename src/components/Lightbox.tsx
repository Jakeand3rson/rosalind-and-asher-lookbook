import { useEffect, useRef, useState } from 'react';
import { indicatorLabel } from '../spreads';
import type { Orientation } from '../types';

type ZoomPage = {
  index: number;
  src: string;
  alt: string;
};

type LightboxProps = {
  pages: ZoomPage[];
  index: number;
  orientation: Orientation;
  total: number;
  onClose: () => void;
};

export function Lightbox({ pages, index, orientation, total, onClose }: LightboxProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const spreadKey = `${orientation}:${index}`;
  const [seenSpread, setSeenSpread] = useState(spreadKey);
  const [closer, setCloser] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 800px)').matches);
  const [focus, setFocus] = useState(0);

  if (seenSpread !== spreadKey) {
    setSeenSpread(spreadKey);
    setFocus(0);
    setCloser(false);
  }

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 800px)');
    const onChange = () => setNarrow(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  const shown = narrow ? pages.slice(focus, focus + 1) : pages;
  const caption = indicatorLabel(index, orientation, total);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={`Look closer, ${caption}`}>
      <div className="lightbox-bar">
        <p>{caption}</p>
        <div className="lightbox-actions">
          {narrow && pages.length > 1
            ? pages.map((page, pageIndex) => (
                <button
                  key={page.index}
                  type="button"
                  className={pageIndex === focus ? 'btn btn-ink' : 'btn'}
                  onClick={() => setFocus(pageIndex)}
                >
                  {page.index === 0 ? 'Cover' : `Page ${page.index + 1}`}
                </button>
              ))
            : null}
          <button type="button" className="btn" onClick={() => setCloser((value) => !value)}>
            {closer ? 'Fit' : 'Closer'}
          </button>
          <button ref={closeRef} type="button" className="btn btn-ink" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
      <div className={closer ? 'zoom-sheet closer' : 'zoom-sheet'}>
        {shown.map((page) => (
          <figure key={page.index}>
            <img src={page.src} alt={page.alt} draggable={false} />
          </figure>
        ))}
      </div>
    </div>
  );
}
