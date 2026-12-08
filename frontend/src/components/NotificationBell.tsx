'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Megaphone, RefreshCw, Wrench } from 'lucide-react';
import { api, type AppNotification } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const ICONS = { game_patch: RefreshCw, build_affected: Wrench, announcement: Megaphone };

function ago(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

const internal = (p: string | null): p is string => !!p && p.startsWith('/') && !p.startsWith('//');

/** Bell with unread count and an anchored panel. Only shows real notifications from the API. */
export default function NotificationBell({ className = '' }: { className?: string }) {
  const { signedIn } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const q = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<{ data: AppNotification[]; unread: number }>('/me/notifications'),
    enabled: signedIn,
    refetchInterval: 60_000,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const readOne = useMutation({ mutationFn: (id: string) => api<void>(`/me/notifications/${id}/read`, { method: 'POST' }), onSuccess: refresh });
  const readAll = useMutation({ mutationFn: () => api<void>('/me/notifications/read-all', { method: 'POST' }), onSuccess: refresh });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (wrap.current && e.target instanceof Node && !wrap.current.contains(e.target)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  if (!signedIn) return null;
  const unread = q.data?.unread ?? 0;

  return (
    <div className={`nbell ${className}`} ref={wrap}>
      <button className="nbell-btn" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}>
        <Bell aria-hidden="true" />
        {unread > 0 && <span className="nbell-count">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="nbell-panel" role="dialog" aria-label="Notifications">
          <div className="nbell-head">
            <b>Notifications</b>
            <button onClick={() => readAll.mutate()} disabled={!unread || readAll.isPending}><CheckCheck aria-hidden="true" /> Mark all as read</button>
          </div>
          {q.isLoading ? <p className="nbell-state" role="status">Loading…</p>
            : q.error ? <p className="nbell-state">Couldn&rsquo;t load notifications. <button className="nbell-link" onClick={() => q.refetch()}>Try again</button></p>
            : q.data!.data.length === 0 ? <p className="nbell-state">You&rsquo;re all caught up. We&rsquo;ll let you know when a patch lands or a saved build is affected.</p>
            : (
              <ul className="nbell-list">
                {q.data!.data.map((n) => {
                  const Icon = ICONS[n.type] ?? Bell;
                  return (
                    <li key={n.id}>
                      <button className={n.read_at ? '' : 'unread'} onClick={() => {
                        if (!n.read_at) readOne.mutate(n.id);
                        setOpen(false);
                        if (internal(n.target_path)) router.push(n.target_path);
                      }}>
                        <Icon aria-hidden="true" />
                        <span><b>{n.title}</b>{n.body && <small>{n.body}</small>}<time dateTime={n.created_at}>{ago(n.created_at)}</time></span>
                        {!n.read_at && <i className="nbell-dot" aria-label="Unread" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
        </div>
      )}
    </div>
  );
}
