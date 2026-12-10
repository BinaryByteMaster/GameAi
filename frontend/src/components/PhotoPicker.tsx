'use client';

import { ImagePlus, X } from 'lucide-react';
import { api, mediaUrl, type BuildPhoto } from '@/lib/api';
import { MAX_UPLOAD_BYTES, PHOTO_TYPES, shrinkPhoto } from '@/lib/photos';

export type PendingPhoto = { file: File; preview: string };

/**
 * Photos already saved (kept) plus photos picked but not uploaded yet (pending),
 * with an "Add photos" tile. Used by the build form and the post composer.
 */
export default function PhotoPicker({ kept, pending, max, onKept, onPending, note, onNote, label }: {
  kept: BuildPhoto[];
  pending: PendingPhoto[];
  max: number;
  onKept: (p: BuildPhoto[]) => void;
  onPending: (p: PendingPhoto[]) => void;
  note: string;
  onNote: (n: string) => void;
  label: string;
}) {
  return (
    <div>
      <span className="muted" style={{ fontSize: 13 }}>{label}</span>
      <div className="photo-picker">
        {kept.map((p) => (
          <figure key={p.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mediaUrl(p.url)} alt="" />
            <button type="button" aria-label="Remove photo" onClick={() => onKept(kept.filter((x) => x.id !== p.id))}><X className="i tiny" /></button>
          </figure>
        ))}
        {pending.map((p) => (
          <figure key={p.preview} className="pending">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.preview} alt="" />
            <button type="button" aria-label="Remove photo" onClick={() => { URL.revokeObjectURL(p.preview); onPending(pending.filter((x) => x !== p)); }}><X className="i tiny" /></button>
          </figure>
        ))}
        {kept.length + pending.length < max && (
          <label className="photo-add">
            <ImagePlus className="i" />
            <span>Add photos</span>
            <input type="file" accept={PHOTO_TYPES} multiple hidden onChange={(e) => {
              const room = max - kept.length - pending.length;
              const files = Array.from(e.target.files || []);
              const ok = files.filter((f) => PHOTO_TYPES.split(',').includes(f.type) && f.size <= MAX_UPLOAD_BYTES).slice(0, room);
              onNote(ok.length < files.length ? `Skipped ${files.length - ok.length} file(s): photos must be JPEG, PNG or WebP, at most 8 MB, and ${max} at most.` : '');
              onPending([...pending, ...ok.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
              e.target.value = '';
            }} />
          </label>
        )}
      </div>
      {note && <small className="muted" role="status" style={{ display: 'block', marginTop: 6 }}>{note}</small>}
    </div>
  );
}

/**
 * Uploads pending photos one by one to `path` (e.g. /builds/<id>/photos). After each
 * upload, `onUploaded` gets the API's answer and the photo that went up.
 */
export async function uploadPhotos<T>(path: string, pending: PendingPhoto[], onNote: (n: string) => void, onUploaded: (res: T, p: PendingPhoto) => void) {
  for (let i = 0; i < pending.length; i++) {
    onNote(`Uploading photo ${i + 1} of ${pending.length}…`);
    const fd = new FormData();
    fd.append('photo', await shrinkPhoto(pending[i].file), 'photo.jpg');
    onUploaded(await api<T>(path, { method: 'POST', body: fd }), pending[i]);
  }
  onNote('');
}
