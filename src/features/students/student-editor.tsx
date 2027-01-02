'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Icons } from '@/components/icons';
import { useConfirm } from '@/components/use-confirm';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { CheckRow } from '@/features/exams/check-row';
import { api } from '@/lib/api';
import type { StudentRecord } from '@/lib/api-types';
import { ifMatch, useCreate, useRun } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { StudentForm } from './student-form';

const ANGLES = ['FRONT', 'LEFT', 'RIGHT'] as const;
type Angle = (typeof ANGLES)[number];

/**
 * The one form for a student, new or existing: details, consent and the three headshots.
 * The pictures are biometric data, so they are taken only with a signed consent form (FR-304).
 */
export function StudentEditor({
  record,
  onDone
}: {
  /** Left out for a new student. */
  record?: StudentRecord;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const run = useRun();
  const create = useCreate();
  const { ask, dialog } = useConfirm();
  const granted = record?.consent_status === 'GRANTED';
  const [consent, setConsent] = useState(granted);
  const [idChecked, setIdChecked] = useState(false);
  const [version, setVersion] = useState('0.1');
  const [files, setFiles] = useState<Partial<Record<Angle, File>>>({});
  const [previews, setPreviews] = useState<Partial<Record<Angle, string>>>({});
  const stored = (angle: Angle) => record?.photos.find((p) => p.angle === angle);
  const chosen = ANGLES.filter((angle) => files[angle]);

  function choose(angle: Angle, file?: File) {
    setFiles({ ...files, [angle]: file });
    const old = previews[angle];
    if (old) URL.revokeObjectURL(old);
    setPreviews({ ...previews, [angle]: file && URL.createObjectURL(file) });
  }

  const record_consent = (id: string, status: 'GRANTED' | 'WITHDRAWN') =>
    run(() =>
      api(`/students/${id}/consents`, {
        method: 'POST',
        body: { status, form_version: version },
        headers: { 'Idempotency-Key': crypto.randomUUID() }
      })
    );

  async function pictures(id: string) {
    // One refused picture must not stop the others; the record says which are missing.
    for (const angle of chosen) {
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
    <>
      <StudentForm
        initial={record}
        submitLabel={t(record ? 'common.save' : 'students.add')}
        onSubmit={async (values) => {
          // A new student gets all three at once; later, any one may be added or replaced.
          const short = !record && consent && chosen.length < ANGLES.length;
          const unchecked = consent && chosen.length > 0 && !idChecked;
          if (short || unchecked || (consent && !version.trim())) {
            toast.error(t(record ? 'students.idUnchecked' : 'students.headshotsMissing'));
            return;
          }
          if (!record) {
            let id = '';
            const made = await run(async () => {
              id = (await create<StudentRecord>('/students', values)).id;
            }, t('students.created'));
            if (!made) return;
            if (consent) {
              if (await record_consent(id, 'GRANTED')) await pictures(id);
              router.push(`/dashboard/students/${id}`);
            }
            onDone();
            return;
          }
          const save = async () => {
            const saved = await run(
              () =>
                api(`/students/${record.id}`, {
                  method: 'PATCH',
                  body: values,
                  headers: ifMatch(record.version)
                }),
              t('students.saved')
            );
            if (!saved) return;
            if (granted && !consent) await record_consent(record.id, 'WITHDRAWN');
            else if (consent && (granted || (await record_consent(record.id, 'GRANTED'))))
              await pictures(record.id);
            onDone();
          };
          // Withdrawing deletes the photos for good, so it is asked first.
          if (granted && !consent) {
            ask(t('students.confirmWithdraw', { name: record.full_name }), save);
          } else await save();
        }}
      >
        <fieldset className='border-border/60 flex flex-col gap-3 border-t pt-4'>
          <legend className='sr-only'>{t('students.headshots')}</legend>
          <p className='text-sm font-medium'>{t('students.headshots')}</p>
          <CheckRow checked={consent} onChange={setConsent}>
            {t('students.signed')}
          </CheckRow>
          {!consent && (
            <FieldDescription>
              {t(granted ? 'students.willWithdraw' : 'students.headshotsNeedConsent')}
            </FieldDescription>
          )}
          {consent && !granted && (
            <Field>
              <FieldLabel htmlFor='consent-form'>{t('students.formVersion')}</FieldLabel>
              <Input
                id='consent-form'
                maxLength={20}
                value={version}
                onChange={(e) => setVersion(e.target.value)}
              />
            </Field>
          )}
          {consent && (
            <CheckRow checked={idChecked} onChange={setIdChecked}>
              {t('photos.idChecked')}
            </CheckRow>
          )}
          {/* Always shown, so that it is plain they are part of the record. */}
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-3'>
            {ANGLES.map((angle) => {
              const photo = stored(angle);
              const shown =
                previews[angle] ??
                (photo && consent
                  ? `/api/v1/students/${record!.id}/photos/${photo.id}`
                  : undefined);
              return (
                <Field key={angle}>
                  <FieldLabel htmlFor={`headshot-${angle}`}>
                    {t('students.headshot', { angle: t(`photos.angle.${angle}`) })}
                  </FieldLabel>
                  <label
                    className={cn(
                      'border-input bg-muted/40 relative flex aspect-[3/4] flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-dashed p-2 text-center',
                      consent ? 'hover:border-brand cursor-pointer' : 'opacity-60'
                    )}
                  >
                    {shown ? (
                      // A local preview, or a picture that needs the session cookie.
                      // oxlint-disable-next-line nextjs/no-img-element
                      <img src={shown} alt='' className='absolute inset-0 size-full object-cover' />
                    ) : (
                      <>
                        <Icons.upload aria-hidden className='text-muted-foreground size-6' />
                        <span className='text-muted-foreground text-xs'>
                          {t('students.choosePicture')}
                        </span>
                      </>
                    )}
                    <Input
                      id={`headshot-${angle}`}
                      type='file'
                      accept='image/jpeg,image/png'
                      className='sr-only'
                      disabled={!consent}
                      onChange={(e) => choose(angle, e.target.files?.[0])}
                    />
                  </label>
                  {photo && consent && !files[angle] && (
                    <Button
                      type='button'
                      size='sm'
                      variant='ghost'
                      onClick={() =>
                        ask(t('photos.confirmRemove', { angle: t(`photos.angle.${angle}`) }), () =>
                          run(() =>
                            api(`/students/${record!.id}/photos/${photo.id}`, {
                              method: 'DELETE'
                            })
                          )
                        )
                      }
                    >
                      {t('photos.remove', { angle: t(`photos.angle.${angle}`) })}
                    </Button>
                  )}
                </Field>
              );
            })}
          </div>
        </fieldset>
      </StudentForm>
      {dialog}
    </>
  );
}
