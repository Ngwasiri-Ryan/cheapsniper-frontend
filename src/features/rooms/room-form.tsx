'use client';

import { useTranslation } from 'react-i18next';
import * as z from 'zod';
import { FieldGroup } from '@/components/ui/field';
import { useAppForm } from '@/lib/form';

export type RoomValues = { building: string; name: string; capacity: number };

export function RoomForm({
  initial,
  submitLabel,
  onSubmit
}: {
  initial?: RoomValues;
  submitLabel: string;
  onSubmit: (values: RoomValues) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const invalid = t('errors.validation_failed');
  const form = useAppForm({
    defaultValues: {
      building: initial?.building ?? '',
      name: initial?.name ?? '',
      capacity: initial?.capacity as number | undefined
    },
    validators: {
      onSubmit: z.object({
        building: z.string().trim().min(1, invalid).max(100),
        name: z.string().trim().min(1, invalid).max(100),
        capacity: z.number({ error: invalid }).int().min(1, invalid).max(1000, invalid)
      })
    },
    onSubmit: async ({ value }) => {
      await onSubmit({ ...value, capacity: value.capacity! });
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
          name='building'
          children={(field) => <field.TextField label={t('rooms.building')} required />}
        />
        <form.AppField
          name='name'
          children={(field) => <field.TextField label={t('rooms.name')} required />}
        />
        <form.AppField
          name='capacity'
          children={(field) => (
            <field.TextField
              label={t('rooms.capacity')}
              required
              type='number'
              min={1}
              max={1000}
            />
          )}
        />
        <form.AppForm>
          <form.SubmitButton>{submitLabel}</form.SubmitButton>
        </form.AppForm>
      </FieldGroup>
    </form>
  );
}
