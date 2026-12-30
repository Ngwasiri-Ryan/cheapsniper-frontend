'use client';

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { Accommodation, Enrolment, Rule } from '@/lib/api-types';
import { CheckRow, toggled } from './check-row';

/** FR-410. Only the adjustment is kept, never the reason for it (BR-21). */
export function AccommodationForm({
  student,
  types,
  onSubmit,
  children
}: {
  student: Enrolment;
  types: Rule['event_type'][];
  onSubmit: (values: Accommodation) => Promise<unknown>;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const current = student.accommodation;
  const [minutes, setMinutes] = useState(String(current?.extra_min ?? 0));
  const [off, setOff] = useState(new Set<string>(current?.suppressed_types));
  const [items, setItems] = useState(current?.allowed_items.join(', ') ?? '');

  function submit(event: FormEvent) {
    event.preventDefault();
    void onSubmit({
      extra_min: Number(minutes),
      suppressed_types: types.filter((type) => off.has(type)),
      allowed_items: items
        .split(',')
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean)
    });
  }

  return (
    <form onSubmit={submit}>
      <FieldGroup>
        {children}
        <FieldDescription>{t('accommodation.help')}</FieldDescription>
        <Field>
          <FieldLabel htmlFor='extra-minutes'>{t('accommodation.extra')}</FieldLabel>
          <Input
            id='extra-minutes'
            type='number'
            min={0}
            max={180}
            step={1}
            required
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </Field>
        <fieldset>
          <legend className='mb-1 text-sm font-medium'>{t('accommodation.suppressed')}</legend>
          {types.map((type) => (
            <CheckRow
              key={type}
              checked={off.has(type)}
              onChange={() => setOff(toggled(off, type))}
            >
              {t(`rules.${type}`)}
            </CheckRow>
          ))}
        </fieldset>
        <Field>
          <FieldLabel htmlFor='allowed-items'>{t('accommodation.items')}</FieldLabel>
          <Input
            id='allowed-items'
            value={items}
            // Letters, spaces and underscores, as the API accepts; commas separate items.
            pattern='[A-Za-z_ ,]*'
            maxLength={300}
            onChange={(e) => setItems(e.target.value)}
          />
          <FieldDescription>{t('accommodation.itemsHelp')}</FieldDescription>
        </Field>
        <Button type='submit'>{t('common.save')}</Button>
      </FieldGroup>
    </form>
  );
}
