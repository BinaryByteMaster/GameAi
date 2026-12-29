'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download, Heart, Layers, MessageCircle, Pencil, Send, Trash2 } from 'lucide-react';
import BuildPhotos from '@/components/BuildPhotos';
import { packSize } from '@/components/PackPicker';
import { ErrorState, GameBadge } from '@/components/ui';
import { api, mediaUrl, POST_KINDS, type Post, type PostComment } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { usePostComments } from '@/lib/queries';

/** "5 min ago", "3 h ago", "2 d ago", else the date. */
export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

const kindLabel = (k: string) => POST_KINDS.find((x) => x.key === k)?.label || k;

function Comments({ post }: { post: Post }) {
  const { signedIn } = useAuth();
  const qc = useQueryClient();
  const list = usePostComments(post.id, true);
  const [text, setText] = useState('');
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['post-comments', post.id] });
    qc.invalidateQueries({ queryKey: ['posts'] });
  };
  const add = useMutation({
    mutationFn: () => api<PostComment>(`/posts/${post.id}/comments`, { method: 'POST', json: { body: text } }),
    onSuccess: () => { setText(''); refresh(); },
  });
  const del = useMutation({
    mutationFn: (id: string) => api(`/posts/${post.id}/comments/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });

  return (
    <div className="pcomments">
      {list.isLoading ? <small className="muted">Loading comments…</small> : list.error ? <ErrorState error={list.error} /> : (
        list.data!.data.length === 0 ? <small className="muted">No comments yet.</small> : (
          <ul>
            {list.data!.data.map((c) => (
              <li key={c.id}>
                <span className="pavatar sm" aria-hidden="true">{c.author.display_name[0]?.toUpperCase()}</span>
                <div>
                  <b>{c.author.display_name}</b> <small className="muted">{timeAgo(c.created_at)}</small>
                  <p>{c.body}</p>
                </div>
                {c.can_delete && (
                  <button type="button" className="pc-del" aria-label="Delete comment" disabled={del.isPending} onClick={() => del.mutate(c.id)}><Trash2 className="i tiny" /></button>
                )}
              </li>
            ))}
          </ul>
        )
      )}
      {signedIn ? (
        <form className="pc-add" onSubmit={(e) => { e.preventDefault(); if (text.trim()) add.mutate(); }}>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Write a comment…" aria-label="Write a comment" />
          <button className="btn-primary sm2" disabled={add.isPending || !text.trim()} aria-label="Post comment"><Send className="i sm" /></button>
        </form>
      ) : <small className="muted"><Link className="link2" href="/login">Sign in</Link> to comment.</small>}
      {(add.error || del.error) && <ErrorState error={add.error || del.error} />}
    </div>
  );
}

/** One community post: author, type, game, text, images, attached build, likes and comments. */
export default function PostCard({ post, onEdit, onDelete }: { post: Post; onEdit?: () => void; onDelete?: () => void }) {
  const { signedIn } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const like = useMutation({
    mutationFn: () => api<Post>(`/posts/${post.id}/like`, { method: post.liked ? 'DELETE' : 'PUT' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['posts'] }),
  });

  return (
    <article className="pcard">
      <header className="pcard-h">
        <span className="pavatar" aria-hidden="true">{post.author.display_name[0]?.toUpperCase()}</span>
        <div className="pcard-who">
          <b>{post.author.display_name}</b>
          <small className="muted">
            <time dateTime={post.created_at} title={new Date(post.created_at).toLocaleString()}>{timeAgo(post.created_at)}</time>
            {post.edited_at && <span title={`Edited ${new Date(post.edited_at).toLocaleString()}`}> · edited</span>}
          </small>
        </div>
        <span className={`pkind ${post.kind}`}>{kindLabel(post.kind)}</span>
        {post.game && <Link className="pgame" href={`/games/${post.game.slug}`}><GameBadge slug={post.game.slug} name={post.game.name} size={18} />{post.game.name}</Link>}
      </header>
      <h3>{post.title}</h3>
      {post.body && <p className="pbody">{post.body}</p>}
      {post.photos.length > 0 && <BuildPhotos photos={post.photos} title={post.title} />}
      {post.files?.length > 0 && (
        <ul className="pfiles" aria-label="Minecraft packs to download">
          {post.files.map((f) => (
            <li key={f.id}>
              <a className="pbuild" href={mediaUrl(f.url)} download={f.name}>
                <Download className="i sm" />
                <span><b>{f.name}</b><small className="muted">Minecraft pack · {packSize(f.bytes)}</small></span>
                <span className="link2">Download</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {post.build && (
        <Link className="pbuild" href={`/builds/${post.build.id}`}>
          <Layers className="i sm" />
          <span><b>{post.build.title}</b><small className="muted">{post.build.game.name}{post.build.character ? ` · ${post.build.character}` : ''} · {post.build.items} items</small></span>
          <span className="link2">Open build</span>
        </Link>
      )}
      <footer className="pcard-f">
        <button type="button" className={`pact ${post.liked ? 'on' : ''}`} aria-pressed={post.liked} disabled={!signedIn || like.isPending}
          title={signedIn ? (post.liked ? 'Unlike' : 'Like') : 'Sign in to like posts'} onClick={() => like.mutate()}>
          <Heart className="i sm" /> {post.likes} <span className="sr-only">likes</span>
        </button>
        <button type="button" className={`pact ${open ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <MessageCircle className="i sm" /> {post.comments} <span className="sr-only">comments</span>
        </button>
        <span className="cx-grow" />
        {onEdit && <button type="button" className="btn-ghost sm" onClick={onEdit}><Pencil className="i sm" /> Edit</button>}
        {onDelete && <button type="button" className="btn-ghost sm btn-danger" onClick={onDelete}><Trash2 className="i sm" /> Delete</button>}
      </footer>
      {open && <Comments post={post} />}
    </article>
  );
}
