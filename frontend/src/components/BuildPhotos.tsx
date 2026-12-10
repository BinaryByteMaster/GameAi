'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { mediaUrl, type BuildPhoto } from '@/lib/api';

// A build's photos as a grid; a photo opens full size, with arrow keys to move.
export default function BuildPhotos({ photos, title }: { photos: BuildPhoto[]; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const move = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + photos.length) % photos.length)), [photos.length]);
  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight') move(1);
      if (e.key === 'ArrowLeft') move(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, move]);

  return (
    <>
      <div className={`bphotos n${Math.min(photos.length, 3)}`}>
        {photos.map((p, i) => (
          <button type="button" key={p.id} onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(p.url)} alt={`${title}, photo ${i + 1}`} width={p.width} height={p.height} loading="lazy" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${title}, photo ${open + 1} of ${photos.length}`} onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mediaUrl(photos[open].url)} alt={`${title}, photo ${open + 1}`} onClick={(e) => e.stopPropagation()} />
          <button type="button" className="lb-close" aria-label="Close" onClick={() => setOpen(null)}><X className="i" /></button>
          {photos.length > 1 && (
            <>
              <button type="button" className="lb-prev" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); move(-1); }}><ChevronLeft className="i" /></button>
              <button type="button" className="lb-next" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); move(1); }}><ChevronRight className="i" /></button>
              <small className="lb-count">{open + 1} / {photos.length}</small>
            </>
          )}
        </div>
      )}
    </>
  );
}
