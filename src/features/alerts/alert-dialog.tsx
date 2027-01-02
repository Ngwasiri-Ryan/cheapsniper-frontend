'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/load-error';
import { StatusDot } from '@/components/status-dot';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import type { AlertAction, AlertDetail, Sighting } from '@/lib/api-types';
import { api } from '@/lib/api';
import { when } from '@/lib/dates';
import { ifMatch, useApi, useRun } from '@/lib/queries';
import { FORMS, type FormName } from './alert-forms';
import { clock, isOpen, Picture, SEVERITY_TONE, STATUS_TONE, useAlertTitle } from './shared';

/** Every time the thing was seen, each with its picture. */
export function Sightings({ events }: { events: Sighting[] }) {
  const { t } = useTranslation();
  return (
    <ul className='flex flex-col gap-4'>
      {events.map((event) => (
        <li key={event.id} className='flex flex-col gap-1 text-sm'>
          {event.source === 'AUTO' && (
            <Picture
              id={event.picture_id}
              alt={t('alerts.pictureAt', { time: clock(event.started_at) })}
              className='aspect-video w-full rounded-md'
            />
          )}
          <span>
            {[
              when(event.started_at),
              event.camera_label,
              event.source === 'MANUAL'
                ? t('alerts.byHand')
                : event.ended_at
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

/** Who did what to the alert, oldest first. */
export function History({ actions }: { actions: AlertAction[] }) {
  const { t } = useTranslation();
  if (actions.length === 0) return null;
  return (
    <ol className='flex flex-col gap-1 text-sm'>
      {actions.map((action, index) => (
        <li key={index}>
          <span className='text-muted-foreground tabular-nums'>{when(action.at)}</span>{' '}
          {action.actor} {t(`alerts.did.${action.action}`)}
          {action.reason && ` · ${t(`alerts.reasons.${action.reason}`)}`}
          {action.note && `: ${action.note}`}
        </li>
      ))}
    </ol>
  );
}

function Detail({ alert, start }: { alert: AlertDetail; start?: FormName }) {
  const { t } = useTranslation();
  const run = useRun();
  // The form keeps the version it was opened on, so that a change by someone else refuses it.
  // Asked for by a key on the list: the dialog opens on that form.
  const [form, setForm] = useState<{ name: FormName; alert: AlertDetail } | null>(() =>
    start && alert.may_act && isOpen(alert) ? { name: start, alert } : null
  );
  const open = (name: FormName) => setForm({ name, alert });
  const acknowledge = () =>
    run(
      () =>
        api(`/alerts/${alert.id}/acknowledge`, {
          method: 'POST',
          headers: ifMatch(alert.version)
        }),
      t('alerts.acknowledged')
    );

  useEffect(() => {
    function key(event: KeyboardEvent) {
      const typing = (event.target as HTMLElement).closest('input, textarea, select');
      if (typing || form || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!alert.may_act || !isOpen(alert)) return;
      if (event.key === 'a' && alert.status === 'NEW') void acknowledge();
      if (event.key === 'd') open('dismiss');
      if (event.key === 'e') open('escalate');
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const Form = form && FORMS[form.name];
  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center gap-x-4 gap-y-1 text-sm'>
        <StatusDot tone={SEVERITY_TONE[alert.severity]}>
          {t(`alerts.severity.${alert.severity}`)}
        </StatusDot>
        <StatusDot tone={STATUS_TONE[alert.status]}>{t(`alerts.status.${alert.status}`)}</StatusDot>
        <span>
          {alert.course_code} · {alert.room}
        </span>
        <span>
          {alert.student
            ? `${alert.student.full_name} (${alert.student.matricule})`
            : t('alerts.nobody')}
        </span>
        {alert.incident_id && (
          <Link
            href={`/dashboard/cases/${alert.incident_id}`}
            className='text-brand hover:underline'
          >
            {alert.incident_reference}
          </Link>
        )}
      </div>
      {alert.needs_second_look && (
        <p className='text-sm font-medium'>{t('alerts.waitingSecond')}</p>
      )}
      {Form ? (
        <Form alert={form.alert} done={() => setForm(null)} />
      ) : (
        <div className='flex flex-wrap gap-2'>
          {alert.may_act && alert.status === 'NEW' && (
            <Button size='sm' onClick={() => void acknowledge()}>
              {t('alerts.acknowledge')}
            </Button>
          )}
          {alert.may_act && isOpen(alert) && (
            <>
              <Button size='sm' variant='outline' onClick={() => open('dismiss')}>
                {t('alerts.dismiss')}
              </Button>
              {alert.exam_mode !== 'SHADOW' && (
                <Button size='sm' variant='outline' onClick={() => open('escalate')}>
                  {t('alerts.escalate')}
                </Button>
              )}
            </>
          )}
          {alert.may_second_look && (
            <Button size='sm' onClick={() => open('second')}>
              {t('alerts.secondLook')}
            </Button>
          )}
          {alert.may_act && !alert.incident_id && (
            <Button size='sm' variant='ghost' onClick={() => open('student')}>
              {t('alerts.assignStudent')}
            </Button>
          )}
          {alert.may_act && (
            <Button size='sm' variant='ghost' onClick={() => open('note')}>
              {t('alerts.addNote')}
            </Button>
          )}
        </div>
      )}
      <History actions={alert.actions} />
      <Sightings events={alert.events} />
    </div>
  );
}

function Body({ id, start }: { id: string; start?: FormName }) {
  const title = useAlertTitle();
  const { t } = useTranslation();
  const detail = useApi<AlertDetail>(`/alerts/${id}`, true, 4000);
  return (
    <>
      <SheetHeader className='border-b pr-12'>
        <SheetTitle>{detail.data ? title(detail.data) : t('alerts.heading')}</SheetTitle>
        <SheetDescription>{t('alerts.observed')}</SheetDescription>
      </SheetHeader>
      <div className='min-h-0 flex-1 overflow-y-auto px-4 pb-4'>
        {detail.data ? (
          <Detail alert={detail.data} start={start} />
        ) : detail.error ? (
          <LoadError error={detail.error} onRetry={detail.reload} />
        ) : (
          <Skeleton className='h-64 w-full' />
        )}
      </div>
    </>
  );
}

export type Opened = { id: string; form?: FormName };

/** One alert: what was seen, what has been done, and what can be done. */
export function AlertView({ opened, onClose }: { opened: Opened | null; onClose: () => void }) {
  return (
    <Sheet open={opened !== null} onOpenChange={(next) => !next && onClose()}>
      {/* 40% wider than the other drawers: the pictures need the room. */}
      <SheetContent className='data-[side=right]:sm:max-w-[50.4rem]'>
        {opened && <Body key={opened.id} id={opened.id} start={opened.form} />}
      </SheetContent>
    </Sheet>
  );
}
