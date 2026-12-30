'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fetchReadiness, type SystemState } from '@/lib/health';

export function SystemStatus() {
  const { t } = useTranslation();
  const [state, setState] = useState<SystemState | 'loading'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Leaving the page or retrying cancels the request in flight (UI-11).
    const controller = new AbortController();
    void fetchReadiness(controller.signal).then((result) => {
      if (!controller.signal.aborted) setState(result);
    });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState('loading');
    setAttempt((n) => n + 1);
  }, []);

  return (
    <main className='flex min-h-dvh flex-col items-center justify-center gap-4 p-6'>
      <h1 className='flex items-center gap-2 text-2xl font-semibold'>
        <Icons.logo className='size-6' />
        {t('app.name')}
      </h1>
      <Card className='w-full max-w-md'>
        <CardHeader>
          <CardTitle>{t('status.heading')}</CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col items-start gap-3'>
          <p role='status'>{t(`status.${state}`)}</p>
          {state !== 'loading' && state !== 'ok' && (
            <Button onClick={retry}>{t('status.retry')}</Button>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
