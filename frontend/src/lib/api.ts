// Typed client for the Go API (/api/v1). The browser only ever talks to this
// public API, with the user's Supabase (or dev) access token as a Bearer token.

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public requestId?: string) {
    super(message);
  }
}

let tokenGetter: () => Promise<string | null> = async () => null;
export function setTokenGetter(fn: () => Promise<string | null>) {
  tokenGetter = fn;
}

/** Headers with the signed-in user's token, if there is one. */
async function authHeaders(init?: HeadersInit): Promise<Headers> {
  const headers = new Headers(init);
  const token = await tokenGetter();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return headers;
}

/** Calls the Go API at /api/v1<path>. Sends `json` as the body; throws ApiError on failure. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = await authHeaders(init.headers);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1${path}`, { ...init, headers, body });
  } catch {
    throw new ApiError(0, 'network', 'Could not reach the GameAkashic API. Is the backend running?');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.code || 'error', data.message || `Request failed (${res.status})`, data.request_id);
  return data as T;
}

/**
 * Sends a file as the raw request body (videos and packs), reporting upload progress
 * from 0 to 1. fetch() can't report upload progress, so this uses XHR.
 */
export async function apiUpload<T>(path: string, file: Blob, contentType: string, onProgress?: (done: number) => void): Promise<T> {
  const headers = await authHeaders();
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/api/v1${path}`);
    headers.forEach((v, k) => xhr.setRequestHeader(k, v));
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    xhr.onerror = () => reject(new ApiError(0, 'network', 'The upload stopped. Check your connection and try again.'));
    xhr.onload = () => {
      let data: { code?: string; message?: string; request_id?: string } = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as T);
      else if (xhr.status === 413) reject(new ApiError(413, 'too_large', data.message || 'That file is too large.'));
      else reject(new ApiError(xhr.status, data.code || 'error', data.message || `Upload failed (${xhr.status})`, data.request_id));
    };
    xhr.send(file);
  });
}

export type List<T> = { data: T[]; page: number; per_page: number; total: number };

export type Provenance = {
  provider: string;
  patch: string;
  source_url: string | null;
  collected_at: string;
  verification_status: 'unverified' | 'verified' | 'sample' | 'disputed';
};

export type Game = {
  id: string;
  slug: string;
  name: string;
  genre: string | null;
  studio: string | null;
  description: string | null;
  support_level: 'full' | 'partial' | 'planned';
  capabilities: Record<string, boolean>;
  current_version: string | null;
  version_status: string | null;
  build_template: BuildTemplate | null;
};

// The shape of a build in one game, from the API (backend store/buildtemplates.go).
export type BuildSlot = {
  key: string;
  label: string;
  hint?: string;
  max: number;
  ordered: boolean;
  sections: string[] | null;
  categories: string[] | null;
  default_category?: string;
  quantity?: 'count' | 'per_min';
};

export type BuildTemplate = {
  kind: string;
  noun: string;
  character?: string;
  slots: BuildSlot[];
  default_slot: string;
};

// A how-to video linked to a build. The site only embeds the host's player.
export type BuildVideo = {
  provider: 'youtube' | 'twitch_video' | 'twitch_clip' | 'vimeo';
  id: string;
  hash?: string;
  start?: number;
  url: string;
};

/** A photo or an uploaded video (kind "video") on a build or a post. */
export type BuildPhoto = { id: string; kind?: 'photo' | 'video'; url: string; width: number; height: number; duration_ms?: number };

export const isVideo = (p: BuildPhoto) => p.kind === 'video';

// Photo URLs from the API's local store (development) are relative to the API.
export const mediaUrl = (u: string) => (u.startsWith('/') ? `${API_URL}${u}` : u);

/** A Minecraft pack on a post, for other players to download. */
export type PostFile = { id: string; name: string; url: string; bytes: number };

export type BuildItem = { position: number; item_id: string | null; name: string; slot: string; quantity: number | null };

export type Item = Provenance & {
  id: string;
  external_id: string;
  name: string;
  cost: number | null;
  tags: string[];
  stats: Record<string, number>;
  effects: { text: string }[];
  builds_from: string[];
  section: string | null;
  category: string | null;
};

export type ItemCategory = {
  id: string;
  section: string;
  name: string;
  position: number;
  source_url: string | null;
  count: number;
};

export type Character = Provenance & {
  id: string;
  external_id: string;
  name: string;
  title: string | null;
  roles: string[];
  stats: Record<string, number>;
};

export type Patch = {
  version: string;
  is_current: boolean;
  released_at: string | null;
  provider: string;
  collected_at: string;
  verification_status: string;
  changes: number;
};

export type Guide = {
  id: string;
  game: string;
  title: string;
  summary: string | null;
  patch: string | null;
  source_url: string | null;
  provider: string;
  collected_at: string;
  verification_status: string;
};

export type Build = {
  id: string;
  title: string;
  description: string | null;
  game: { id: string; slug: string; name: string };
  character: string | null;
  visibility: 'private' | 'public';
  version: number;
  patch: string | null;
  is_stale: boolean;
  items: BuildItem[];
  assumptions: Record<string, unknown>;
  video: BuildVideo | null;
  photos: BuildPhoto[];
  owner: { id: string; display_name: string };
  is_owner: boolean;
  is_saved: boolean;
  forked_from: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  preferences: Record<string, unknown>;
  is_public: boolean;
  birth_date: string | null;
  plan: 'free' | 'standard' | 'plus';
  created_at: string;
};

export type AppNotification = {
  id: string;
  type: 'game_patch' | 'build_affected' | 'announcement';
  title: string;
  body: string | null;
  target_path: string | null;
  created_at: string;
  read_at: string | null;
};

// A community post on the Game Hub (backend store/posts.go).
export type PostKind = 'build' | 'tip' | 'strategy' | 'question' | 'discussion';
export const POST_KINDS: { key: PostKind; label: string }[] = [
  { key: 'build', label: 'Build' },
  { key: 'tip', label: 'Tip' },
  { key: 'strategy', label: 'Strategy' },
  { key: 'question', label: 'Question' },
  { key: 'discussion', label: 'Discussion' },
];

export type Post = {
  id: string;
  kind: PostKind;
  title: string;
  body: string;
  game: { id: string; slug: string; name: string } | null;
  build: { id: string; title: string; character: string | null; game: { id: string; slug: string; name: string }; items: number } | null;
  photos: BuildPhoto[];
  files: PostFile[];
  author: { id: string; display_name: string };
  is_owner: boolean;
  likes: number;
  liked: boolean;
  comments: number;
  created_at: string;
  updated_at: string;
  edited_at: string | null;
};

/** Fields of a new post, or the ones to change. game "" = no particular game; build "" = none. */
export type PostInput = { kind?: PostKind; title?: string; body?: string; game?: string; build?: string };

export type PostComment = {
  id: string;
  body: string;
  author: { id: string; display_name: string };
  is_owner: boolean;
  can_delete: boolean;
  created_at: string;
};

export type ChatSession = { id: string; title: string; game: string | null; patch: string | null; updated_at: string };
export type Citation = { title: string; url?: string; provider: string; patch?: string };
export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations: Citation[];
  provider: string | null;
  is_mock: boolean;
  created_at: string;
};

export type BuildInput = {
  game?: string;
  character?: string | null;
  title?: string;
  description?: string | null;
  video_url?: string;
  items?: (string | { name: string; slot: string; quantity?: number | null })[];
  assumptions?: Record<string, unknown>;
};

/**
 * POST /chat and read the server-sent events (SSE) as they arrive:
 *   meta  -> { session_id, provider, mock }   once, first
 *   delta -> { text }                         many times, one piece of the answer each
 *   done  -> { citations }                    once, last
 *   error -> { code, message }                if the answer failed part-way
 */
export async function streamChat(
  body: { message: string; game?: string; patch?: string; session_id?: string },
  on: { meta?: (m: { session_id: string; provider: string; mock: boolean }) => void; delta?: (t: string) => void; done?: (c: Citation[]) => void },
  signal?: AbortSignal,
) {
  const headers = await authHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch(`${API_URL}/api/v1/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  }).catch(() => {
    throw new ApiError(0, 'network', 'Could not reach the GameAkashic API.');
  });
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.code || 'error', data.message || 'Chat failed');
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const block = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const ev = /^event: (.*)$/m.exec(block)?.[1];
      const raw = /^data: (.*)$/m.exec(block)?.[1];
      if (!ev || !raw) continue;
      const data = JSON.parse(raw);
      if (ev === 'meta') on.meta?.(data);
      else if (ev === 'delta') on.delta?.(data.text);
      else if (ev === 'done') on.done?.(data.citations || []);
      else if (ev === 'error') throw new ApiError(500, data.code, data.message);
    }
  }
}
