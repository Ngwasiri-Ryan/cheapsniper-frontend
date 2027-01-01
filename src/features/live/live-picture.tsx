'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { splitter } from '@/lib/mjpeg';
import { cn } from '@/lib/utils';

/** No new picture for this long means the view is no longer live. */
const STALLED_MS = 5000;
const RETRY_MS = 3000;

/**
 * The live picture of one camera. It reconnects by itself, says so when it is not live, and
 * closes the stream when it leaves the screen (UI-11).
 */
export function LivePicture({
  cameraId,
  label,
  hold = false,
  onPicture,
  className
}: {
  cameraId: string;
  label: string;
  /** Keep the picture now on screen. Nothing is saved. */
  hold?: boolean;
  onPicture?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const image = useRef<HTMLImageElement>(null);
  const held = useRef(hold);
  const tell = useRef(onPicture);
  const [state, setState] = useState<'connecting' | 'live' | 'lost'>('connecting');

  useEffect(() => {
    held.current = hold;
    tell.current = onPicture;
  }, [hold, onPicture]);

  useEffect(() => {
    let closed = false;
    let request: AbortController;
    let retry: ReturnType<typeof setTimeout>;
    let stall: ReturnType<typeof setTimeout>;
    let url = '';

    const show = (jpeg: Uint8Array<ArrayBuffer>) => {
      clearTimeout(stall);
      stall = setTimeout(() => request.abort(), STALLED_MS);
      setState('live');
      if (held.current || !image.current) return;
      const next = URL.createObjectURL(new Blob([jpeg], { type: 'image/jpeg' }));
      image.current.src = next;
      if (url) URL.revokeObjectURL(url);
      url = next;
      tell.current?.();
    };

    const watch = async () => {
      request = new AbortController();
      stall = setTimeout(() => request.abort(), STALLED_MS * 2);
      try {
        const response = await fetch(`/api/v1/cameras/${cameraId}/stream`, {
          signal: request.signal,
          cache: 'no-store'
        });
        // An access token that has run out is renewed by any ordinary call.
        if (response.status === 401) await api('/auth/me', { signal: request.signal });
        if (response.ok && response.body) {
          const reader = response.body.getReader();
          const take = splitter(show);
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            take(value);
          }
        }
      } catch {
        // Whatever went wrong, the answer is the same: say so and try again.
      }
      clearTimeout(stall);
      request.abort();
      if (closed) return;
      setState('lost');
      retry = setTimeout(() => void watch(), RETRY_MS);
    };

    void watch();
    return () => {
      closed = true;
      clearTimeout(retry);
      clearTimeout(stall);
      request.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [cameraId]);

  return (
    <div className={cn('bg-muted relative aspect-video overflow-hidden rounded-md', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a blob that changes many times a second */}
      <img
        ref={image}
        alt={t('live.pictureOf', { camera: label })}
        className={cn('size-full object-contain', state === 'connecting' && 'invisible')}
      />
      {state !== 'live' && (
        <p
          role='status'
          className='bg-background/85 absolute inset-x-0 bottom-0 px-3 py-2 text-center text-sm'
        >
          {t(`live.${state}`)}
        </p>
      )}
    </div>
  );
}
