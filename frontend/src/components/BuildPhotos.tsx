'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { isVideo, mediaUrl, type BuildPhoto } from '@/lib/api';

// A build's or post's uploaded videos (each with the browser's own player),
// then its photos as a grid; a photo opens full size, with arrow keys to move.
// Videos load only their first frame until someone presses play, to keep
// storage egress low.
export default function BuildPhotos({ photos: media, title }: { photos: BuildPhoto[]; title: string }) {
  const videos = media.filter(isVideo);
  const photos = media.filter((p) => !isVideo(p));
  const count = photos.length;
  const [open, setOpen] = useState<number | null>(null);
  const move = useCallback((d: number) => setOpen((i) => (i === null ? i : (i + d + count) % count)), [count]);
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
      {videos.map((v, i) => (
        <div key={v.id} className="bvideo-up" style={{ aspectRatio: `${v.width} / ${v.height}`, width: `min(100%, 860px, ${Math.round(560 * v.width / v.height)}px)` }}>
          <video src={`${mediaUrl(v.url)}#t=0.5`} controls playsInline preload="metadata"
            aria-label={videos.length > 1 ? `${title}, video ${i + 1}` : `${title}, video`} />
        </div>
      ))}
      {photos.length > 0 && <div className={`bphotos n${Math.min(photos.length, 3)}`}>
        {photos.map((p, i) => (
          <button type="button" key={p.id} onClick={() => setOpen(i)} aria-label={`Open photo ${i + 1} of ${photos.length}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(p.url)} alt={`${title}, photo ${i + 1}`} width={p.width} height={p.height} loading="lazy" />
          </button>
        ))}
      </div>}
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
