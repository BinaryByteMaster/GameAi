'use client';

import { useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import type { BuildVideo as Video } from '@/lib/api';

export const PROVIDER_NAMES: Record<Video['provider'], string> = {
  youtube: 'YouTube',
  twitch_video: 'Twitch',
  twitch_clip: 'Twitch clip',
  vimeo: 'Vimeo',
};

function embedUrl(v: Video): string {
  const parent = typeof window === 'undefined' ? 'localhost' : window.location.hostname;
  const s = v.start || 0;
  switch (v.provider) {
    case 'youtube':
      return `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0${s ? `&start=${s}` : ''}`;
    case 'twitch_video': {
      const t = `${Math.floor(s / 3600)}h${Math.floor((s % 3600) / 60)}m${s % 60}s`;
      return `https://player.twitch.tv/?video=v${v.id}&parent=${encodeURIComponent(parent)}&autoplay=true${s ? `&time=${t}` : ''}`;
    }
    case 'twitch_clip':
      return `https://clips.twitch.tv/embed?clip=${encodeURIComponent(v.id)}&parent=${encodeURIComponent(parent)}&autoplay=true`;
    case 'vimeo':
      return `https://player.vimeo.com/video/${v.id}?autoplay=1${v.hash ? `&h=${v.hash}` : ''}${s ? `#t=${s}s` : ''}`;
  }
}

// The build's how-to video. The host's player (and its cookies) loads only
// after the viewer presses play.
export default function BuildVideo({ v, title }: { v: Video; title: string }) {
  const [on, setOn] = useState(false);
  const name = PROVIDER_NAMES[v.provider];
  return (
    <div className="bvideo">
      <div className="bvideo-frame">
        {on ? (
          <iframe
            src={embedUrl(v)}
            title={`${title}: video on ${name}`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" className="bvideo-poster" onClick={() => setOn(true)} aria-label={`Play video on ${name}`}>
            {v.provider === 'youtube' && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            )}
            <span className="bvideo-play"><Play className="i" /></span>
            <small>Plays from {name}</small>
          </button>
        )}
      </div>
      <a className="link2 bvideo-link" href={v.url} target="_blank" rel="noopener noreferrer">
        Open on {name} <ExternalLink className="i tiny" />
      </a>
    </div>
  );
}
