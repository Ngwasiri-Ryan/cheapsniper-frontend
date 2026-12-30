'use client';

import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, setCsrf, whenSignedOut } from '@/lib/api';
import { activeRoles, type Me, type Role } from '@/lib/api-types';

const IDLE_MS = 15 * 60 * 1000;

type Auth = {
  me: Me | null;
  loading: boolean;
  roles: Role[];
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const queries = useQueryClient();

  /** Nothing of one person stays on screen or in memory for the next. */
  const forget = useCallback(() => {
    setMe(null);
    queries.clear();
  }, [queries]);

  const reload = useCallback(async () => {
    try {
      const found = await api<Me>('/auth/me');
      setCsrf(found.csrf_token);
      setMe(found);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const signIn = useCallback(
    async (username: string, password: string) => {
      const session = await api<Me>('/auth/login', {
        method: 'POST',
        body: { username, password }
      });
      setCsrf(session.csrf_token);
      queries.clear();
      await reload();
    },
    [reload, queries]
  );

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    forget();
  }, [forget]);

  useEffect(() => {
    whenSignedOut(forget);
    // oxlint-disable-next-line react/set-state-in-effect -- state changes only after the server answers
    void reload();
  }, [reload, forget]);

  // FR-103: an unattended screen signs itself out.
  useEffect(() => {
    if (!me) return;
    let timer = setTimeout(signOut, IDLE_MS);
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(signOut, IDLE_MS);
    };
    const events = ['keydown', 'pointerdown', 'pointermove'];
    events.forEach((name) => window.addEventListener(name, restart));
    return () => {
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, restart));
    };
  }, [me, signOut]);

  const value = useMemo(
    () => ({ me, loading, roles: me ? activeRoles(me.user) : [], signIn, signOut, reload }),
    [me, loading, signIn, signOut, reload]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth needs an AuthProvider');
  return auth;
}
