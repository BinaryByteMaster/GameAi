'use client';

import { useQuery } from '@tanstack/react-query';
import { api, type Build, type Character, type Game, type Guide, type Item, type ItemCategory, type List, type Patch, type Post, type PostComment } from './api';

const qs = (o: Record<string, string | number | string[] | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) {
    if (Array.isArray(v)) v.filter(Boolean).forEach((x) => p.append(k, x));
    else if (v !== undefined && v !== '') p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const useGames = (q = '', support = '') =>
  useQuery({ queryKey: ['games', q, support], queryFn: () => api<List<Game>>(`/games${qs({ q, support, per_page: 50 })}`) });

export const useGame = (id: string) => useQuery({ queryKey: ['game', id], queryFn: () => api<Game>(`/games/${id}`), enabled: !!id });

// section and category may list several values: an item matches any of them.
export type ItemFilter = { q?: string; tag?: string; section?: string | string[]; category?: string | string[]; page?: number; perPage?: number };

export const useItems = (game: string, f: ItemFilter = {}) =>
  useQuery({
    queryKey: ['items', game, f],
    queryFn: () => api<List<Item>>(`/games/${game}/items${qs({ q: f.q, tag: f.tag, section: f.section, category: f.category, page: f.page, per_page: f.perPage ?? 24 })}`),
    enabled: !!game,
  });

export const useItemCategories = (game: string) =>
  useQuery({
    queryKey: ['item-categories', game],
    queryFn: () => api<{ data: ItemCategory[] }>(`/games/${game}/item-categories`),
    enabled: !!game,
  });

export const useCharacters = (game: string, q = '') =>
  useQuery({ queryKey: ['chars', game, q], queryFn: () => api<List<Character>>(`/games/${game}/characters${qs({ q, per_page: 100 })}`), enabled: !!game });

export const usePatches = (game: string) =>
  useQuery({ queryKey: ['patches', game], queryFn: () => api<{ data: Patch[] }>(`/games/${game}/patches`), enabled: !!game });

export const useGuides = (game = '', patch = '', q = '') =>
  useQuery({ queryKey: ['guides', game, patch, q], queryFn: () => api<List<Guide>>(`/guides${qs({ game, patch, q })}`) });

export const usePublicBuilds = (game = '', q = '', page = 1) =>
  useQuery({ queryKey: ['builds', game, q, page], queryFn: () => api<List<Build>>(`/builds${qs({ game, q, page, per_page: 12 })}`) });

export const useMyBuilds = (enabled: boolean) =>
  useQuery({ queryKey: ['my-builds'], queryFn: () => api<List<Build>>('/me/builds?per_page=100'), enabled });

export const useSavedBuilds = (enabled: boolean, page = 1) =>
  useQuery({ queryKey: ['saved-builds', page], queryFn: () => api<List<Build>>(`/me/saved-builds?per_page=12&page=${page}`), enabled });

export const useBuild = (id: string) => useQuery({ queryKey: ['build', id], queryFn: () => api<Build>(`/builds/${id}`), enabled: !!id });

export type PostFilter = { game?: string; kind?: string; q?: string; page?: number };

export const usePosts = (f: PostFilter) =>
  useQuery({ queryKey: ['posts', f], queryFn: () => api<List<Post>>(`/posts${qs({ game: f.game, kind: f.kind, q: f.q, page: f.page, per_page: 10 })}`) });

export const useMyPosts = (enabled: boolean, f: PostFilter = {}) =>
  useQuery({ queryKey: ['posts', 'mine', f], queryFn: () => api<List<Post>>(`/me/posts${qs({ kind: f.kind, q: f.q, page: f.page, per_page: 10 })}`), enabled });

export const usePostComments = (id: string, enabled: boolean) =>
  useQuery({ queryKey: ['post-comments', id], queryFn: () => api<{ data: PostComment[] }>(`/posts/${id}/comments`), enabled });
