'use client';

import { ImagePlus, Play, X } from 'lucide-react';
import { api, apiUpload, isVideo, mediaUrl, type BuildPhoto } from '@/lib/api';
import {
  formatDuration, MAX_UPLOAD_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_MINUTES, MAX_VIDEOS, MEDIA_TYPES, PHOTO_TYPES,
  readVideo, shrinkPhoto, VIDEO_TYPES, type VideoInfo,
} from '@/lib/photos';

/** A photo or video picked but not uploaded yet. `video` is set for videos. */
export type PendingPhoto = { file: File; preview: string; video?: VideoInfo };

const isVideoFile = (f: File) => VIDEO_TYPES.split(',').includes(f.type) || /\.(mp4|m4v|mov|webm)$/i.test(f.name);

/**
 * Photos and videos already saved (kept) plus ones picked but not uploaded yet
 * (pending), with an "Add photos or video" tile. Used by the build form and
 * the post composer. `max` counts photos; `maxVideos` counts videos.
 */
export default function PhotoPicker({ kept, pending, max, maxVideos = MAX_VIDEOS, onKept, onPending, note, onNote, label }: {
  kept: BuildPhoto[];
  pending: PendingPhoto[];
  max: number;
  maxVideos?: number;
  onKept: (p: BuildPhoto[]) => void;
  onPending: (p: PendingPhoto[]) => void;
  note: string;
  onNote: (n: string) => void;
  label: string;
}) {
  const photos = kept.filter((p) => !isVideo(p)).length + pending.filter((p) => !p.video).length;
  const videos = kept.filter(isVideo).length + pending.filter((p) => p.video).length;
  const photoRoom = max - photos;
  const videoRoom = maxVideos - videos;

  async function pick(files: File[]) {
    const added: PendingPhoto[] = [];
    const skipped: string[] = [];
    let pr = photoRoom;
    let vr = videoRoom;
    for (const file of files) {
      if (isVideoFile(file)) {
        if (vr <= 0) { skipped.push(`${file.name}: ${maxVideos === 1 ? 'only one video fits' : `at most ${maxVideos} videos`}`); continue; }
        if (file.size > MAX_VIDEO_BYTES) { skipped.push(`${file.name}: videos can be at most 30 MB`); continue; }
        let info: VideoInfo;
        try {
          info = await readVideo(file);
        } catch {
          skipped.push(`${file.name}: this browser can't play it. Save it as MP4 (H.264) and try again`);
          continue;
        }
        if (info.durationMs > MAX_VIDEO_MINUTES * 60_000 + 500) { skipped.push(`${file.name}: videos can be at most ${MAX_VIDEO_MINUTES} minutes`); continue; }
        added.push({ file, preview: URL.createObjectURL(file), video: info });
        vr--;
      } else if (PHOTO_TYPES.split(',').includes(file.type)) {
        if (pr <= 0) { skipped.push(`${file.name}: ${max} photos at most`); continue; }
        if (file.size > MAX_UPLOAD_BYTES) { skipped.push(`${file.name}: photos can be at most 8 MB`); continue; }
        added.push({ file, preview: URL.createObjectURL(file) });
        pr--;
      } else {
        skipped.push(`${file.name}: not a JPEG, PNG, WebP, MP4, MOV or WebM file`);
      }
    }
    onNote(skipped.length ? `Skipped ${skipped.join('; ')}.` : '');
    onPending([...pending, ...added]);
  }

  return (
    <div>
      <span className="muted" style={{ fontSize: 13 }}>{label}</span>
      <div className="photo-picker">
        {kept.map((p) => (
          <figure key={p.id} className={isVideo(p) ? 'vid' : undefined}>
            {isVideo(p)
              ? <video src={`${mediaUrl(p.url)}#t=0.5`} muted playsInline preload="metadata" aria-label="Uploaded video" />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={mediaUrl(p.url)} alt="" />}
            {isVideo(p) && <VideoTag ms={p.duration_ms} />}
            <button type="button" aria-label={isVideo(p) ? 'Remove video' : 'Remove photo'} onClick={() => onKept(kept.filter((x) => x.id !== p.id))}><X className="i tiny" /></button>
          </figure>
        ))}
        {pending.map((p) => (
          <figure key={p.preview} className={`pending${p.video ? ' vid' : ''}`}>
            {p.video
              ? <video src={`${p.preview}#t=0.5`} muted playsInline preload="metadata" aria-label={p.file.name} />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={p.preview} alt="" />}
            {p.video && <VideoTag ms={p.video.durationMs} />}
            <button type="button" aria-label={p.video ? 'Remove video' : 'Remove photo'} onClick={() => { URL.revokeObjectURL(p.preview); onPending(pending.filter((x) => x !== p)); }}><X className="i tiny" /></button>
          </figure>
        ))}
        {(photoRoom > 0 || videoRoom > 0) && (
          <label className="photo-add">
            <ImagePlus className="i" />
            <span>{photoRoom > 0 ? 'Add photos' : 'Add a video'}</span>
            {photoRoom > 0 && videoRoom > 0 && <small>or a video</small>}
            <input type="file" accept={photoRoom > 0 && videoRoom > 0 ? MEDIA_TYPES : photoRoom > 0 ? PHOTO_TYPES : VIDEO_TYPES} multiple hidden onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = '';
              void pick(files);
            }} />
          </label>
        )}
      </div>
      {note && <small className="muted" role="status" style={{ display: 'block', marginTop: 6 }}>{note}</small>}
    </div>
  );
}

function VideoTag({ ms }: { ms?: number }) {
  return <span className="vid-tag"><Play className="i tiny" />{ms != null ? formatDuration(ms) : 'Video'}</span>;
}

/**
 * Uploads pending photos and videos one by one to `path` (e.g. /builds/<id>/photos;
 * videos go to the matching /videos). After each upload, `onUploaded` gets the
 * API's answer and the file that went up.
 */
export async function uploadPhotos<T>(path: string, pending: PendingPhoto[], onNote: (n: string) => void, onUploaded: (res: T, p: PendingPhoto) => void) {
  for (let i = 0; i < pending.length; i++) {
    const p = pending[i];
    const of = pending.length > 1 ? ` ${i + 1} of ${pending.length}` : '';
    if (p.video) {
      const q = new URLSearchParams({ width: String(p.video.width), height: String(p.video.height), duration_ms: String(p.video.durationMs) });
      const type = p.file.type || (/\.webm$/i.test(p.file.name) ? 'video/webm' : 'video/mp4');
      onNote(`Uploading video${of}…`);
      onUploaded(await apiUpload<T>(`${path.replace(/\/photos$/, '/videos')}?${q}`, p.file, type,
        (done) => onNote(`Uploading video${of}… ${Math.round(done * 100)}%`)), p);
      continue;
    }
    onNote(`Uploading photo${of}…`);
    const fd = new FormData();
    fd.append('photo', await shrinkPhoto(p.file), 'photo.jpg');
    onUploaded(await api<T>(path, { method: 'POST', body: fd }), p);
  }
  onNote('');
}
