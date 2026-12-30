'use client';

import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { when } from '@/lib/dates';
import { useAuth } from './auth-provider';
import { PasswordForm } from './password-form';

/** FR-104: nothing else is reachable until the password has been changed. */
export function ForcedPasswordView() {
  const { t } = useTranslation();
  const { me, reload, signOut } = useAuth();
  const reset = me?.password_reset;

  return (
    <main className='flex min-h-dvh items-center justify-center p-4'>
      <Card className='w-full max-w-md'>
        <CardHeader>
          <CardTitle>
            <h1>{t('password.forced')}</h1>
          </CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col gap-4'>
          {reset && (
            <Alert>
              <AlertDescription>
                {t('password.resetBy', {
                  name: reset.by ?? t('password.operator'),
                  at: when(reset.at)
                })}
              </AlertDescription>
            </Alert>
          )}
          <PasswordForm onDone={() => void reload()} />
          <Button variant='ghost' onClick={() => void signOut()}>
            {t('shell.signOut')}
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
