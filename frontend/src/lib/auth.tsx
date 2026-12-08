'use client';

// Sign-in state. With NEXT_PUBLIC_SUPABASE_URL set, Supabase Auth handles email,
// Google, Discord and Facebook. Without it (local development), the API's dev
// sign-in issues a short-lived token so the app can still be tried.

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { api, setTokenGetter, type Profile } from './api';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const DEV_KEY = 'gak.devToken';

export const supabase: SupabaseClient | null = SUPABASE_URL && SUPABASE_ANON ? createClient(SUPABASE_URL, SUPABASE_ANON) : null;
export const authMode: 'supabase' | 'dev' = supabase ? 'supabase' : 'dev';

async function currentToken(): Promise<string | null> {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(DEV_KEY);
}
setTokenGetter(currentToken);

// Supabase reports OAuth failures as error / error_description in the query or hash.
export function readAuthError(): string | null {
  if (typeof window === 'undefined') return null;
  for (const raw of [location.search.slice(1), location.hash.slice(1)]) {
    const q = new URLSearchParams(raw);
    const d = q.get('error_description') || q.get('error');
    if (d) return d.replace(/\+/g, ' ').slice(0, 200);
  }
  return null;
}

type Me = { profile: Profile; email: string };
type AuthState = {
  ready: boolean;
  signedIn: boolean;
  me: Me | null;
  refresh: () => Promise<void>;
  devSignIn: (name: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);

  const refresh = useCallback(async () => {
    const tok = await currentToken();
    if (!tok) {
      setMe(null);
      setReady(true);
      return;
    }
    try {
      let m = await api<Me>('/me');
      // The sign-up form stores the birthday in the account's metadata (there's no session
      // yet when email confirmation is on). Copy it to the profile on the first sign-in.
      if (supabase && !m.profile.birth_date) {
        const { data } = await supabase.auth.getUser();
        const bd = data.user?.user_metadata?.birth_date;
        if (typeof bd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(bd)) {
          try {
            await api('/me', { method: 'PATCH', json: { birth_date: bd } });
            m = await api<Me>('/me');
          } catch { /* keep the sign-in; the user can add it in Settings */ }
        }
      }
      setMe(m);
    } catch {
      if (!supabase) window.localStorage.removeItem(DEV_KEY);
      setMe(null);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    // A failed social sign-in comes back with error details in the URL (query or hash),
    // wherever Supabase sends it. Show them on the login page instead of failing silently.
    const authError = readAuthError();
    if (authError && !location.pathname.startsWith('/login')) {
      location.replace(`/login?authError=${encodeURIComponent(authError)}`);
      return;
    }
  }, []);

  useEffect(() => {
    // Sync with the external session store (Supabase or localStorage).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange(() => {
      refresh();
      qc.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [refresh, qc]);

  const devSignIn = useCallback(
    async (name: string) => {
      const r = await api<{ access_token: string }>('/dev/login', { method: 'POST', json: { name } });
      window.localStorage.setItem(DEV_KEY, r.access_token);
      await refresh();
      qc.invalidateQueries();
    },
    [refresh, qc],
  );

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    window.localStorage.removeItem(DEV_KEY);
    setMe(null);
    qc.clear();
  }, [qc]);

  const value = useMemo(() => ({ ready, signedIn: !!me, me, refresh, devSignIn, signOut }), [ready, me, refresh, devSignIn, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be inside AuthProvider');
  return v;
}
