'use client';

import { useTranslation } from 'react-i18next';
import * as z from 'zod';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form';

export type ExamValues = {
  course_code: string;
  course_name: string;
  starts_at: string;
  duration_min: number;
};

/** The value a datetime-local input expects, in the user's own time zone. */
const toLocal = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function DetailsForm({
  initial,
  submitLabel,
  onSubmit
}: {
  initial?: ExamValues;
  /** Without one there is no button: leaving a changed field saves. */
  submitLabel?: string;
  onSubmit: (values: ExamValues) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const invalid = t('errors.validation_failed');
  const form = useAppForm({
    defaultValues: {
      course_code: initial?.course_code ?? '',
      course_name: initial?.course_name ?? '',
      starts_at: initial ? toLocal(initial.starts_at) : '',
      duration_min: (initial?.duration_min ?? 120) as number | undefined
    },
    validators: {
      onSubmit: z.object({
        course_code: z.string().trim().min(1, invalid).max(20, invalid),
        course_name: z.string().trim().min(1, invalid).max(200),
        starts_at: z.string().min(1, invalid),
        duration_min: z.number({ error: invalid }).int().min(15, invalid).max(360, invalid)
      })
    },
    onSubmit: async ({ value }) => {
      await onSubmit({
        ...value,
        starts_at: new Date(value.starts_at).toISOString(),
        duration_min: value.duration_min!
      });
    }
  });

  const changed = () => {
    const now = form.state.values;
    return (
      !!initial &&
      (now.course_code !== initial.course_code ||
        now.course_name !== initial.course_name ||
        now.starts_at !== toLocal(initial.starts_at) ||
        now.duration_min !== initial.duration_min)
    );
  };

  return (
    // Saving on leaving a field is not an interaction of its own: the fields are what is used.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <form
      noValidate
      onBlur={() => {
        if (!submitLabel && changed()) void form.handleSubmit();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FieldGroup>
        <form.AppField
          name='course_code'
          children={(field) => <field.TextField label={t('exams.courseCode')} required />}
        />
        <form.AppField
          name='course_name'
          children={(field) => <field.TextField label={t('exams.courseName')} required />}
        />
        <form.AppField
          name='starts_at'
          children={(field) => (
            <field.TextField label={t('exams.startsAt')} required type='datetime-local' />
          )}
        />
        <form.AppField
          name='duration_min'
          children={(field) => (
            <field.TextField
              label={t('exams.duration')}
              required
              type='number'
              min={15}
              max={360}
            />
          )}
        />
        {submitLabel && (
          <form.AppForm>
            <form.SubmitButton>{submitLabel}</form.SubmitButton>
          </form.AppForm>
        )}
      </FieldGroup>
    </form>
  );
}
