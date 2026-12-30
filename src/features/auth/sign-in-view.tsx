'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as z from 'zod';
import { Icons } from '@/components/icons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FieldGroup } from '@/components/ui/field';
import { ApiError } from '@/lib/api';
import { useAppForm } from '@/lib/form';
import { useErrorText } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { useAuth } from './auth-provider';
import { InteractiveGridPattern } from './components/interactive-grid';

/** SCR-01. */
export function SignInView() {
  const { t } = useTranslation();
  const { me, signIn } = useAuth();
  const router = useRouter();
  const errorText = useErrorText();
  const [error, setError] = useState<ApiError | null>(null);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (me) router.replace('/dashboard/overview');
  }, [me, router]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const form = useAppForm({
    defaultValues: { username: '', password: '' },
    validators: {
      onSubmit: z.object({
        username: z.string().min(1, t('errors.validation_failed')),
        password: z.string().min(1, t('errors.validation_failed'))
      })
    },
    onSubmit: async ({ value }) => {
      setError(null);
      try {
        await signIn(value.username, value.password);
      } catch (caught) {
        const failure = caught as ApiError;
        setError(failure);
        setWait(failure.status === 429 ? (failure.retryAfter ?? 1) : 0);
        form.setFieldValue('password', '');
      }
    }
  });

  // The countdown message goes when the wait is over.
  const shown =
    error && !(error.status === 429 && wait === 0)
      ? new ApiError(error.status, error.code, wait)
      : null;

  return (
    <div className='relative flex min-h-screen flex-col items-center justify-center overflow-hidden md:grid lg:max-w-none lg:grid-cols-2 lg:px-0'>
      <div className='relative hidden h-full flex-col p-10 lg:flex dark:border-r'>
        <div className='bg-sidebar absolute inset-0' />
        <div className='text-sidebar-foreground relative z-20 flex items-center gap-2 text-lg font-medium'>
          <Icons.logo className='size-6' />
          {t('app.name')}
        </div>
        <InteractiveGridPattern
          className={cn(
            'mask-[radial-gradient(400px_circle_at_center,white,transparent)]',
            'inset-x-0 inset-y-[0%] h-full skew-y-12'
          )}
        />
        <p className='text-sidebar-foreground relative z-20 mt-auto text-lg'>
          {t('login.tagline')}
        </p>
      </div>
      <div className='flex h-full items-center justify-center p-4 lg:p-8'>
        <form
          noValidate
          className='w-full max-w-sm'
          onSubmit={(e) => {
            e.preventDefault();
            void form.handleSubmit();
          }}
        >
          <FieldGroup>
            <h1 className='text-2xl font-semibold tracking-tight'>{t('login.heading')}</h1>
            <form.AppField
              name='username'
              children={(field) => (
                <field.TextField
                  label={t('login.username')}
                  autoComplete='username'
                  maxLength={64}
                />
              )}
            />
            <form.AppField
              name='password'
              children={(field) => (
                <field.TextField
                  label={t('login.password')}
                  type='password'
                  autoComplete='current-password'
                  maxLength={128}
                />
              )}
            />
            {shown && (
              <Alert variant='destructive'>
                <AlertDescription>{errorText(shown)}</AlertDescription>
              </Alert>
            )}
            <form.AppForm>
              <form.SubmitButton disabled={wait > 0}>{t('login.submit')}</form.SubmitButton>
            </form.AppForm>
          </FieldGroup>
        </form>
      </div>
    </div>
  );
}
