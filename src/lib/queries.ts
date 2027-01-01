'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { api, ApiError } from './api';

/** Loads a path of the API. Leaving the screen cancels the request. */
export function useApi<T>(path: string, enabled = true, everyMs?: number) {
  const query = useQuery({
    queryKey: ['api', path],
    queryFn: ({ signal }) => api<T>(path, { signal }),
    enabled,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: everyMs,
    // A new page or filter keeps the old rows until the new ones arrive.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1].split('?')[0] === path.split('?')[0] ? previous : undefined
  });
  return {
    data: query.data,
    error: query.error as ApiError | null,
    loading: query.isPending,
    reload: () => void query.refetch()
  };
}

/** The server's code, in words. */
export function useErrorText() {
  const { t } = useTranslation();
  return useCallback(
    (error: ApiError) =>
      t([`errors.${error.code}`, 'errors.unknown'], { seconds: error.retryAfter }),
    [t]
  );
}

/**
 * Runs a change, says why if it was refused, and reloads what is on screen.
 * Resolves to false if it was refused.
 */
export function useRun() {
  const client = useQueryClient();
  const errorText = useErrorText();
  return useCallback(
    async (work: () => Promise<unknown>, done?: string) => {
      try {
        await work();
        if (done) toast.success(done);
        return true;
      } catch (error) {
        toast.error(errorText(error as ApiError));
        return false;
      } finally {
        await client.invalidateQueries({ queryKey: ['api'] });
      }
    },
    [client, errorText]
  );
}

/** A POST that creates something: the same content keeps its key, so a retry is harmless. */
export function useCreate() {
  const last = useRef({ content: '', key: '' });
  return <T>(path: string, body: unknown) => {
    const content = path + JSON.stringify(body);
    if (last.current.content !== content) last.current = { content, key: crypto.randomUUID() };
    const { key } = last.current;
    return api<T>(path, { method: 'POST', body, headers: { 'Idempotency-Key': key } }).then(
      (result) => {
        last.current = { content: '', key: '' };
        return result;
      }
    );
  };
}

export const ifMatch = (version: number) => ({ 'If-Match': `"${version}"` });
