'use client';

import { useTranslation } from 'react-i18next';
import * as z from 'zod';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form';

export type StudentValues = { matricule: string; full_name: string; programme: string | null };

export function StudentForm({
  initial,
  submitLabel,
  onSubmit,
  children
}: {
  initial?: StudentValues;
  submitLabel: string;
  onSubmit: (values: StudentValues) => Promise<unknown>;
  /** Further fields, above the button. */
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const invalid = t('errors.validation_failed');
  const form = useAppForm({
    defaultValues: {
      matricule: initial?.matricule ?? '',
      full_name: initial?.full_name ?? '',
      programme: initial?.programme ?? ''
    },
    validators: {
      onSubmit: z.object({
        matricule: z.string().regex(/^[A-Za-z0-9_-]{3,32}$/, invalid),
        full_name: z.string().trim().min(1, invalid).max(200),
        programme: z.string().max(100)
      })
    },
    onSubmit: async ({ value }) => {
      await onSubmit({ ...value, programme: value.programme.trim() || null });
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
        <form.AppField
          name='matricule'
          children={(field) => <field.TextField label={t('students.matricule')} required />}
        />
        <form.AppField
          name='full_name'
          children={(field) => <field.TextField label={t('students.fullName')} required />}
        />
        <form.AppField
          name='programme'
          children={(field) => <field.TextField label={t('students.programme')} />}
        />
        {children}
        <form.AppForm>
          <form.SubmitButton>{submitLabel}</form.SubmitButton>
        </form.AppForm>
      </FieldGroup>
    </form>
  );
}
