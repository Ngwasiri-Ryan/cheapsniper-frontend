'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { LoadError } from '@/components/load-error';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import type { Alert, AlertDetail } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';

const picture = (id: string) => `/api/v1/evidence/${id}/content`;
const clock = (at: string) => new Date(at).toLocaleTimeString();

function Picture({ id, alt, className }: { id: string | null; alt: string; className: string }) {
  const { t } = useTranslation();
  if (!id) {
    return (
      <span
        className={`${className} bg-muted text-muted-foreground flex items-center justify-center text-center text-xs`}
      >
        {t('alerts.noPicture')}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- private, never cached or resized
  return <img src={picture(id)} alt={alt} className={`${className} bg-muted object-contain`} />;
}

/** Every time the thing was seen, each with its picture. */
function Sightings({ alert }: { alert: Alert }) {
  const { t } = useTranslation();
  const detail = useApi<AlertDetail>(`/alerts/${alert.id}`);
  if (detail.error) return <LoadError error={detail.error} onRetry={detail.reload} />;
  if (!detail.data) return <Skeleton className='h-64 w-full' />;
  return (
    <ul className='flex max-h-[70vh] flex-col gap-4 overflow-y-auto'>
      {detail.data.events.map((event) => (
        <li key={event.id} className='flex flex-col gap-1 text-sm'>
          <Picture
            id={event.picture_id}
            alt={t('alerts.pictureAt', { time: clock(event.started_at) })}
            className='aspect-video w-full rounded-md'
          />
          <span>
            {[
              when(event.started_at),
              event.camera_label,
              event.ended_at
                ? t('alerts.lasted', { seconds: Math.round((event.duration_ms ?? 0) / 1000) })
                : t('alerts.ongoing'),
              event.confidence !== null &&
                t('alerts.certainty', { percent: Math.round(event.confidence * 100) })
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What the system observed in a room, newest first. It states observations only (BR-14). */
export function AlertsPanel({ examRoomId }: { examRoomId: string }) {
  const { t } = useTranslation();
  const alerts = useApi<{ items: Alert[]; total: number }>(
    `/alerts?exam_room_id=${examRoomId}`,
    true,
    1500
  );
  const [open, setOpen] = useState<Alert | null>(null);
  return (
    <Card role='region' aria-label={t('alerts.heading')} className='self-start'>
      <CardHeader>
        <CardTitle>
          {t('alerts.heading')}
          {alerts.data ? ` (${alerts.data.total})` : ''}
        </CardTitle>
      </CardHeader>
      <CardContent aria-live='polite'>
        {alerts.error ? (
          <LoadError error={alerts.error} onRetry={alerts.reload} />
        ) : !alerts.data ? (
          <Skeleton className='h-24 w-full' />
        ) : alerts.data.items.length === 0 ? (
          <p className='text-muted-foreground text-sm'>{t('alerts.none')}</p>
        ) : (
          <ul className='flex max-h-[70vh] flex-col gap-2 overflow-y-auto'>
            {alerts.data.items.map((alert) => (
              <li key={alert.id}>
                <button
                  type='button'
                  onClick={() => setOpen(alert)}
                  className='hover:bg-muted flex w-full gap-3 rounded-md border p-2 text-left text-sm'
                >
                  <Picture id={alert.picture_id} alt='' className='h-14 w-20 shrink-0 rounded' />
                  <span className='flex min-w-0 flex-col'>
                    <span className='flex items-center gap-1.5 font-medium'>
                      <Icons.warning className='text-destructive size-4 shrink-0' />
                      {t(`alerts.type.${alert.type}`)}
                    </span>
                    <span className='text-muted-foreground truncate'>
                      {[clock(alert.last_event_at), alert.camera_label].filter(Boolean).join(' · ')}
                    </span>
                    {alert.event_count > 1 && (
                      <span className='text-muted-foreground'>
                        {t('alerts.times', { count: alert.event_count })}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className='sm:max-w-2xl'>
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{t(`alerts.type.${open.type}`)}</DialogTitle>
                <DialogDescription>{t('alerts.observed')}</DialogDescription>
              </DialogHeader>
              <Sightings alert={open} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
