'use client';

import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { ApiError } from '@/lib/api';
import { useErrorText } from '@/lib/queries';

/** A load that failed, with a way to try again (UI-01). */
export function LoadError({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  return (
    <Alert variant='destructive'>
      <AlertDescription className='flex items-center justify-between gap-3'>
        {errorText(error)}
        <Button variant='outline' size='sm' onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
