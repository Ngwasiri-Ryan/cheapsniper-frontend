'use client';

import { StatusDot } from '@/components/status-dot';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/features/auth/auth-provider';
import { PasswordForm } from '@/features/auth/password-form';
import { SettingsSection } from '@/features/settings/components/settings-section';
import { api } from '@/lib/api';
import type { OwnSession } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi, useRun } from '@/lib/queries';
import { device } from './device';

/** SCR-24. */
export function AccountScreen() {
  const { t } = useTranslation();
  const { me } = useAuth();
  const sessions = useApi<OwnSession[]>('/auth/sessions');
  const run = useRun();
  const [changed, setChanged] = useState(false);

  return (
    <Page title={t('account.heading')} description={t('account.description')}>
      <div className='flex max-w-2xl flex-col gap-10'>
        <SettingsSection title={t('account.profile')} description=''>
          <div className='flex flex-col gap-2'>
            <p>
              {me?.user.full_name} ({me?.user.username})
            </p>
            <div className='flex flex-wrap gap-2'>
              {me?.user.roles.map((r) => (
                <Badge key={r.role} variant='outline'>
                  {t(`roles.${r.role}`)}
                </Badge>
              ))}
            </div>
          </div>
        </SettingsSection>
        <SettingsSection title={t('account.sessions')} description=''>
          {sessions.error && <LoadError error={sessions.error} onRetry={sessions.reload} />}
          {sessions.loading && <Skeleton className='h-16 w-full' />}
          <ul className='divide-border/60 flex flex-col divide-y'>
            {sessions.data?.map((session) => (
              <li key={session.id} className='flex items-center justify-between gap-3 py-3 text-sm'>
                <span className='min-w-0'>
                  <span className='block truncate' title={session.user_agent ?? undefined}>
                    {device(session.user_agent ?? '') ?? t('account.unknownDevice')}
                  </span>
                  <span className='text-muted-foreground'>
                    {session.ip} · {when(session.last_used_at)}
                  </span>
                </span>
                {session.current ? (
                  <StatusDot tone='good' className='shrink-0 whitespace-nowrap'>
                    {t('account.thisDevice')}
                  </StatusDot>
                ) : (
                  <Button
                    size='sm'
                    variant='outline'
                    className='shrink-0'
                    onClick={() =>
                      void run(() => api(`/auth/sessions/${session.id}`, { method: 'DELETE' }))
                    }
                  >
                    {t('account.end')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </SettingsSection>
        <SettingsSection title={t('account.password')} description=''>
          {changed && (
            <Alert>
              <AlertDescription>{t('account.passwordChanged')}</AlertDescription>
            </Alert>
          )}
          <PasswordForm
            onDone={() => {
              setChanged(true);
              sessions.reload();
            }}
          />
        </SettingsSection>
      </div>
    </Page>
  );
}
