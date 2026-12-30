'use client';

import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import * as z from 'zod';
import { FieldDescription, FieldGroup } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';
import { useAppForm } from '@/lib/form';
import { useErrorText } from '@/lib/queries';

export const MIN_PASSWORD = 12;

/** SCR-02: current, new and repeated password. */
export function PasswordForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const form = useAppForm({
    defaultValues: { current: '', next: '', repeat: '' },
    validators: {
      onSubmit: z
        .object({
          current: z.string().min(1, t('errors.validation_failed')),
          next: z.string().min(MIN_PASSWORD, t('password.rules', { count: MIN_PASSWORD })),
          repeat: z.string()
        })
        .refine((v) => v.next === v.repeat, {
          path: ['repeat'],
          message: t('password.mismatch')
        })
    },
    onSubmit: async ({ value }) => {
      try {
        await api('/auth/password', {
          method: 'POST',
          body: { current_password: value.current, new_password: value.next }
        });
        form.reset();
        onDone();
      } catch (error) {
        toast.error(errorText(error as ApiError));
      }
    }
  });

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FieldGroup>
        <FieldDescription>{t('password.rules', { count: MIN_PASSWORD })}</FieldDescription>
        <form.AppField
          name='current'
          children={(field) => (
            <field.TextField
              label={t('password.current')}
              type='password'
              autoComplete='current-password'
              maxLength={128}
            />
          )}
        />
        <form.AppField
          name='next'
          children={(field) => (
            <field.TextField
              label={t('password.next')}
              type='password'
              autoComplete='new-password'
              maxLength={128}
            />
          )}
        />
        <form.AppField
          name='repeat'
          children={(field) => (
            <field.TextField
              label={t('password.repeat')}
              type='password'
              autoComplete='new-password'
              maxLength={128}
            />
          )}
        />
        <form.AppForm>
          <form.SubmitButton className='self-start'>{t('password.submit')}</form.SubmitButton>
        </form.AppForm>
      </FieldGroup>
    </form>
  );
}
