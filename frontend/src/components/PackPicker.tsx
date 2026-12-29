'use client';

import { useState } from 'react';
import { FileArchive, Plus, X } from 'lucide-react';
import { apiUpload, type Post, type PostFile } from '@/lib/api';

// The API checks the same limits (backend media/pack.go, store/postfiles.go).
const MAX_PACKS = 3;
const MAX_PACK_BYTES = 5 * 1024 * 1024;

export const packSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** Minecraft packs on a post: ones already saved (kept) and ones picked but not uploaded yet (pending). */
export default function PackPicker({ kept, pending, onKept, onPending }: {
  kept: PostFile[];
  pending: File[];
  onKept: (f: PostFile[]) => void;
  onPending: (f: File[]) => void;
}) {
  const [note, setNote] = useState('');
  const room = MAX_PACKS - kept.length - pending.length;

  function pick(files: File[]) {
    const added: File[] = [];
    const skipped: string[] = [];
    for (const f of files) {
      if (!/\.mcpack$/i.test(f.name)) skipped.push(`${f.name}: not a .mcpack file`);
      else if (f.size > MAX_PACK_BYTES) skipped.push(`${f.name}: packs can be at most 5 MB`);
      else if (added.length >= room) skipped.push(`${f.name}: ${MAX_PACKS} packs at most`);
      else added.push(f);
    }
    setNote(skipped.length ? `Skipped ${skipped.join('; ')}.` : '');
    onPending([...pending, ...added]);
  }

  return (
    <div>
      <span className="muted" style={{ fontSize: 13 }}>Minecraft packs (optional): up to {MAX_PACKS} .mcpack files other players can download, 5 MB each. Packs with scripts can&apos;t be shared here.</span>
      <div className="pack-picker">
        {kept.map((f) => (
          <div key={f.id} className="pack-row">
            <FileArchive className="i sm" /><b>{f.name}</b><small className="muted">{packSize(f.bytes)}</small>
            <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onKept(kept.filter((x) => x.id !== f.id))}><X className="i tiny" /></button>
          </div>
        ))}
        {pending.map((f, i) => (
          <div key={`${f.name}-${i}`} className="pack-row pending">
            <FileArchive className="i sm" /><b>{f.name}</b><small className="muted">{packSize(f.size)}</small>
            <button type="button" aria-label={`Remove ${f.name}`} onClick={() => onPending(pending.filter((x) => x !== f))}><X className="i tiny" /></button>
          </div>
        ))}
        {room > 0 && (
          <label className="btn-ghost sm pack-add">
            <Plus className="i sm" /> Add a .mcpack
            <input type="file" accept=".mcpack" multiple className="sr-only" onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = '';
              pick(files);
            }} />
          </label>
        )}
      </div>
      {note && <small className="muted" role="status" style={{ display: 'block', marginTop: 6 }}>{note}</small>}
    </div>
  );
}

/** Uploads pending packs to the post one by one; `onUploaded` gets the API's answer and the file that went up. */
export async function uploadPacks(post: string, pending: File[], onNote: (n: string) => void, onUploaded: (res: Post, f: File) => void) {
  for (const f of pending) {
    onNote(`Uploading ${f.name}…`);
    onUploaded(await apiUpload<Post>(`/posts/${post}/files?name=${encodeURIComponent(f.name)}`, f, 'application/octet-stream'), f);
  }
  if (pending.length) onNote('');
}
