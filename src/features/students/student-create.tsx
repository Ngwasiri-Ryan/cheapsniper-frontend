'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { CheckRow } from '@/features/exams/check-row';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { StudentRecord } from '@/lib/api-types';
import { useCreate, useRun } from '@/lib/queries';
import { StudentForm } from './student-form';

const ANGLES = ['FRONT', 'LEFT', 'RIGHT'] as const;

/**
 * A new student with their three headshots. The pictures are biometric data, so they are
 * taken only with a signed consent form (FR-304); without one the record is made alone.
 */
export function StudentCreate({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const run = useRun();
  const create = useCreate();
  const [consent, setConsent] = useState(false);
  const [idChecked, setIdChecked] = useState(false);
  const [version, setVersion] = useState('0.1');
  const [files, setFiles] = useState<Partial<Record<(typeof ANGLES)[number], File>>>({});

  async function send(id: string) {
    const recorded = await run(() =>
      api(`/students/${id}/consents`, {
        method: 'POST',
        body: { status: 'GRANTED', form_version: version },
        headers: { 'Idempotency-Key': crypto.randomUUID() }
      })
    );
    if (!recorded) return;
    // One refused picture must not stop the other two; the record says which are missing.
    for (const angle of ANGLES) {
      const body = new FormData();
      body.set('angle', angle);
      body.set('id_checked', 'true');
      body.set('file', files[angle]!);
      await run(() =>
        api(`/students/${id}/photos`, {
          method: 'POST',
          body,
          headers: { 'Idempotency-Key': crypto.randomUUID() }
        })
      );
    }
  }

  return (
    <StudentForm
      submitLabel={t('students.add')}
      onSubmit={async (values) => {
        if (consent && (!idChecked || !version.trim() || ANGLES.some((a) => !files[a]))) {
          toast.error(t('students.headshotsMissing'));
          return;
        }
        let id = '';
        const made = await run(async () => {
          id = (await create<StudentRecord>('/students', values)).id;
        }, t('students.created'));
        if (!made) return;
        if (consent) {
          await send(id);
          router.push(`/dashboard/students/${id}`);
        }
        onDone();
      }}
    >
      <fieldset className='border-border/60 flex flex-col gap-3 border-t pt-4'>
        <legend className='sr-only'>{t('students.headshots')}</legend>
        <p className='text-sm font-medium'>{t('students.headshots')}</p>
        <CheckRow checked={consent} onChange={setConsent}>
          {t('students.signed')}
        </CheckRow>
        {consent ? (
          <>
            <Field>
              <FieldLabel htmlFor='consent-form'>{t('students.formVersion')}</FieldLabel>
              <Input
                id='consent-form'
                maxLength={20}
                value={version}
                onChange={(e) => setVersion(e.target.value)}
              />
            </Field>
            <CheckRow checked={idChecked} onChange={setIdChecked}>
              {t('photos.idChecked')}
            </CheckRow>
            {ANGLES.map((angle) => (
              <Field key={angle}>
                <FieldLabel htmlFor={`headshot-${angle}`}>
                  {t('students.headshot', { angle: t(`photos.angle.${angle}`) })}
                </FieldLabel>
                <Input
                  id={`headshot-${angle}`}
                  type='file'
                  accept='image/jpeg,image/png'
                  onChange={(e) => setFiles({ ...files, [angle]: e.target.files?.[0] })}
                />
              </Field>
            ))}
          </>
        ) : (
          <FieldDescription>{t('students.headshotsNeedConsent')}</FieldDescription>
        )}
      </fieldset>
    </StudentForm>
  );
}
