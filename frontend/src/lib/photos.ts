// Shrinks a photo in the browser before upload: longest side at most 1600px,
// JPEG. The API re-checks and re-encodes it anyway; this just keeps uploads
// small on slow connections. Formats the browser can't draw are sent as is.
const MAX_EDGE = 1600;
export const MAX_PHOTOS = 6;
export const MAX_POST_PHOTOS = 4;
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

export async function shrinkPhoto(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#0A203B';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

// Uploaded videos. Storage on the free plan is small, so video files are small;
// the API checks the same limits (backend media/video.go, store/videos.go).
export const MAX_VIDEOS = 1;
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
export const MAX_VIDEO_MINUTES = 5;
export const VIDEO_TYPES = 'video/mp4,video/webm,video/quicktime';
export const MEDIA_TYPES = `${PHOTO_TYPES},${VIDEO_TYPES}`;

export type VideoInfo = { width: number; height: number; durationMs: number };

/**
 * Reads a video's size and length in the browser. Fails when this browser
 * can't play the file (for example HEVC .mov from an iPhone on Windows),
 * since most viewers wouldn't be able to either.
 */
export function readVideo(file: File): Promise<VideoInfo> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    const done = () => { URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); };
    const timer = setTimeout(() => { done(); reject(new Error('unreadable')); }, 15000);
    v.onloadedmetadata = () => {
      clearTimeout(timer);
      const info = { width: v.videoWidth, height: v.videoHeight, durationMs: Math.round(v.duration * 1000) };
      done();
      if (!info.width || !info.height || !Number.isFinite(info.durationMs)) reject(new Error('unreadable'));
      else resolve(info);
    };
    v.onerror = () => { clearTimeout(timer); done(); reject(new Error('unreadable')); };
    v.src = url;
  });
}

export const formatDuration = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
