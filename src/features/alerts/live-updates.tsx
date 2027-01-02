'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';

const CHANGED = ['alert.changed', 'incident.changed'];
/** At most one reload a second, however many alerts arrive at once. */
const PAUSE_MS = 1000;

/**
 * Listens to the server's stream (API-90) and asks again for alerts and cases when they change.
 * Screens also ask on a timer, so nothing is lost if the stream drops.
 */
export function LiveUpdates() {
  const client = useQueryClient();
  const { roles } = useAuth();
  const wanted = roles.length > 0;
  useEffect(() => {
    if (!wanted || typeof EventSource === 'undefined') return;
    let source: EventSource;
    let pending: ReturnType<typeof setTimeout> | undefined;
    let again: ReturnType<typeof setTimeout> | undefined;
    const reload = () => {
      pending ??= setTimeout(() => {
        pending = undefined;
        void client.invalidateQueries({
          predicate: ({ queryKey }) => /^\/(alerts|incidents)/.test(String(queryKey[1]))
        });
      }, PAUSE_MS);
    };
    const connect = () => {
      source = new EventSource('/api/v1/stream');
      for (const name of CHANGED) source.addEventListener(name, reload);
      source.onerror = () => {
        // The browser gives up when refused, as with an expired token: renew it, then return.
        if (source.readyState !== EventSource.CLOSED) return;
        clearTimeout(again);
        again = setTimeout(() => {
          api('/auth/me').then(connect, () => {});
        }, 5000);
      };
    };
    connect();
    return () => {
      source.close();
      clearTimeout(pending);
      clearTimeout(again);
    };
  }, [client, wanted]);
  return null;
}
