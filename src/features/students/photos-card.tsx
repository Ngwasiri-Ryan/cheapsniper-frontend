'use client';

import { StatusDot } from '@/components/status-dot';
import { useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useConfirm } from '@/components/use-confirm';
import { api } from '@/lib/api';
import type { Photo, StudentRecord } from '@/lib/api-types';
import { useRun } from '@/lib/queries';
import { cn } from '@/lib/utils';

const ANGLES = ['FRONT', 'LEFT', 'RIGHT'] as const;

const PHOTO_TONE = { PENDING: 'wait', ACCEPTED: 'good', REJECTED: 'bad' } as const;

/** SCR-10: the three enrolment photos. Each look at one is recorded in the audit log. */
export function PhotosCard({ student }: { student: StudentRecord }) {
  const { t } = useTranslation();
  const run = useRun();
  const { ask, dialog } = useConfirm();
  const [idChecked, setIdChecked] = useState(false);
  const allowed = student.consent_status === 'GRANTED';
  const url = (photo: Photo) => `/students/${student.id}/photos/${photo.id}`;

  function upload(angle: string, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const body = new FormData();
    body.set('angle', angle);
    body.set('id_checked', String(idChecked));
    body.set('file', file);
    void run(
      () =>
        api(`/students/${student.id}/photos`, {
          method: 'POST',
          body,
          headers: { 'Idempotency-Key': crypto.randomUUID() }
        }),
      t('photos.saved')
    );
  }

  return (
    <Card className='lg:col-span-2'>
      <CardHeader>
        <CardTitle>{t('photos.heading')}</CardTitle>
        <CardDescription>{t(allowed ? 'photos.help' : 'photos.needsConsent')}</CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-4'>
        {allowed && (
          <Label className='flex items-center gap-2'>
            <Checkbox checked={idChecked} onCheckedChange={(value) => setIdChecked(!!value)} />
            {t('photos.idChecked')}
          </Label>
        )}
        <ul className='grid gap-4 sm:grid-cols-3'>
          {ANGLES.map((angle) => {
            const photo = student.photos.find((p) => p.angle === angle);
            const name = t(`photos.angle.${angle}`);
            return (
              <li key={angle} className='flex flex-col items-start gap-2'>
                <span className='flex items-center gap-2 text-sm font-medium'>
                  {name}
                  {photo && (
                    <StatusDot tone={PHOTO_TONE[photo.status]} className='font-normal'>
                      {t(`photos.status.${photo.status}`)}
                    </StatusDot>
                  )}
                </span>
                {photo?.reason && (
                  <p className='text-destructive text-sm'>{t(`errors.${photo.reason}`)}</p>
                )}
                {photo ? (
                  // The picture needs the session cookie, so it cannot go through next/image.
                  // oxlint-disable-next-line nextjs/no-img-element
                  <img
                    src={`/api/v1${url(photo)}`}
                    alt={t('photos.alt', { angle: name, name: student.full_name })}
                    className='bg-muted aspect-4/5 w-full max-w-56 rounded-lg border object-cover'
                  />
                ) : (
                  <div className='bg-muted text-muted-foreground flex aspect-4/5 w-full max-w-56 items-center justify-center rounded-lg border border-dashed text-sm'>
                    {t('photos.none')}
                  </div>
                )}
                {allowed && (
                  <div className='flex gap-2'>
                    <label
                      className={cn(
                        buttonVariants({ variant: 'outline', size: 'sm' }),
                        idChecked ? 'cursor-pointer' : 'pointer-events-none opacity-50'
                      )}
                    >
                      {t(photo ? 'photos.replace' : 'photos.upload', { angle: name })}
                      <input
                        type='file'
                        accept='image/jpeg,image/png'
                        className='sr-only'
                        disabled={!idChecked}
                        onChange={(event) => upload(angle, event)}
                      />
                    </label>
                    {photo && (
                      <Button
                        size='sm'
                        variant='ghost'
                        onClick={() =>
                          ask(t('photos.confirmRemove', { angle: name }), () =>
                            run(() => api(url(photo), { method: 'DELETE' }))
                          )
                        }
                      >
                        {t('photos.remove', { angle: name })}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
      {dialog}
    </Card>
  );
}
