'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { DeleteSheet } from '@/components/delete-sheet';
import { FormSheet } from '@/components/form-sheet';
import { Icons } from '@/components/icons';
import { LoadError } from '@/components/load-error';
import { StatusDot } from '@/components/status-dot';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { Exam, ExamRoom, Readiness } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi, useCreate, useRun } from '@/lib/queries';
import { CameraState } from '@/features/live/camera-tile';
import { roomName } from './format';

const TONE = { PLANNED: 'off', RUNNING: 'good', PAUSED: 'wait', ENDED: 'off' } as const;

type Send = (path: string, body: unknown, done: string) => Promise<boolean>;

/** The server's rule too: a room can be started from this long before it begins. */
const EARLY_MS = 60 * 60_000;

/** What is and is not ready, and the button that starts anyway. */
function StartPanel({ room, send, onClose }: { room: ExamRoom; send: Send; onClose: () => void }) {
  const { t } = useTranslation();
  const ready = useApi<Readiness>(`/exam-rooms/${room.id}/readiness`);
  if (ready.error) return <LoadError error={ready.error} onRetry={ready.reload} />;
  if (!ready.data) return <Skeleton className='h-48 w-full' />;
  const { cameras, cameras_ready, students, students_without_template } = ready.data;
  const warnings = !cameras_ready || students_without_template > 0;

  const checks = [
    [
      cameras_ready,
      cameras.length
        ? t('running.cameras', {
            online: cameras.filter((c) => c.status === 'ONLINE').length,
            count: cameras.length
          })
        : t('running.noCameras')
    ],
    [
      students_without_template === 0,
      t('running.templates', { missing: students_without_template, count: students })
    ]
  ] as const;

  return (
    <div className='flex flex-col gap-4'>
      <ul className='flex flex-col gap-2 text-sm'>
        {checks.map(([passed, text]) => (
          <li key={text} className='flex items-start gap-2'>
            {passed ? (
              <Icons.circleCheck className='text-brand mt-0.5 size-4 shrink-0' />
            ) : (
              <Icons.warning className='text-destructive mt-0.5 size-4 shrink-0' />
            )}
            {text}
          </li>
        ))}
      </ul>
      <p className='text-muted-foreground text-sm'>{t('running.noCapture')}</p>
      <Button
        onClick={async () => {
          const started = await send(
            `/exam-rooms/${room.id}/start`,
            { accept_warnings: warnings },
            t('running.started')
          );
          if (started) onClose();
        }}
      >
        {t(warnings ? 'running.startAnyway' : 'running.start')}
      </Button>
    </div>
  );
}

function ReasonForm({
  minutes,
  submit,
  onSubmit
}: {
  /** Asked for only when a room is extended. */
  minutes?: boolean;
  submit: string;
  onSubmit: (reason: string, minutes: number) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [extra, setExtra] = useState('10');

  function send(event: FormEvent) {
    event.preventDefault();
    void onSubmit(reason.trim(), Number(extra));
  }

  return (
    <form onSubmit={send}>
      <FieldGroup>
        {minutes && (
          <Field>
            <FieldLabel htmlFor='room-minutes'>{t('running.minutes')}</FieldLabel>
            <Input
              id='room-minutes'
              type='number'
              min={1}
              max={120}
              required
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor='room-reason'>{t('common.reason')}</FieldLabel>
          <Input
            id='room-reason'
            required
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <Button type='submit' disabled={!reason.trim()}>
          {submit}
        </Button>
      </FieldGroup>
    </form>
  );
}

/** How each camera of a running room is, asked again every few seconds (FR-207). */
function RoomCameras({ roomId }: { roomId: string }) {
  const { t } = useTranslation();
  const ready = useApi<Readiness>(`/exam-rooms/${roomId}/readiness`, true, 5000);
  if (ready.error) return <LoadError error={ready.error} onRetry={ready.reload} />;
  if (!ready.data) return <Skeleton className='h-6 w-full' />;
  if (!ready.data.cameras.length) {
    return <p className='text-muted-foreground text-sm'>{t('running.noCameras')}</p>;
  }
  return (
    <ul aria-label={t('rooms.cameras')} className='flex w-full flex-col gap-1 text-sm'>
      {ready.data.cameras.map((camera) => (
        <li key={camera.id} className='flex items-center justify-between gap-2'>
          <span className='truncate'>{camera.label}</span>
          <CameraState camera={camera} />
        </li>
      ))}
    </ul>
  );
}

type Panel = { kind: 'start' | 'pause' | 'extend' | 'end'; room: ExamRoom };

/** One card for each room of a scheduled or running exam, with what can be done to it now. */
export function RoomControl({ exam, officer }: { exam: Exam; officer: boolean }) {
  const { t } = useTranslation();
  const create = useCreate();
  const run = useRun();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [abandoning, setAbandoning] = useState(false);
  const [early, setEarly] = useState<ExamRoom | null>(null);
  const begin = (room: ExamRoom) => {
    if (Date.now() < Date.parse(room.starts_at) - EARLY_MS) setEarly(room);
    else setPanel({ kind: 'start', room });
  };
  const close = () => setPanel(null);
  const send: Send = (path, body, done) => run(() => create(path, body), done);
  const open = (kind: Panel['kind'], room: ExamRoom) => () => setPanel({ kind, room });
  const name = panel ? roomName(panel.room) : '';

  return (
    <section aria-label={t('running.heading')} className='flex flex-col gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-base font-medium'>{t('running.heading')}</h2>
        {officer && exam.state === 'RUNNING' && (
          <Button size='sm' variant='destructive' onClick={() => setAbandoning(true)}>
            {t('running.abandon')}
          </Button>
        )}
      </div>
      <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-3'>
        {exam.rooms.map((room) => (
          <Card key={room.id} role='group' aria-label={roomName(room)}>
            <CardHeader>
              <CardTitle>{roomName(room)}</CardTitle>
              <CardDescription>{t('running.until', { time: when(room.ends_at) })}</CardDescription>
            </CardHeader>
            <CardContent className='flex flex-col items-start gap-3'>
              <StatusDot tone={TONE[room.state]} className='text-sm font-medium'>
                {t(`running.states.${room.state}`)}
              </StatusDot>
              {(room.state === 'RUNNING' || room.state === 'PAUSED') && (
                <RoomCameras roomId={room.id} />
              )}
              <div className='flex flex-wrap gap-2'>
                {room.state === 'PLANNED' && (
                  <Button size='sm' onClick={() => begin(room)}>
                    {t('running.start')}
                  </Button>
                )}
                {(room.state === 'RUNNING' || room.state === 'PAUSED') && (
                  <Link
                    href={`/dashboard/live/${room.id}`}
                    className={buttonVariants({ size: 'sm' })}
                  >
                    {t('live.watch')}
                  </Link>
                )}
                {room.state === 'RUNNING' && (
                  <Button size='sm' variant='outline' onClick={open('pause', room)}>
                    {t('running.pause')}
                  </Button>
                )}
                {room.state === 'PAUSED' && (
                  <Button
                    size='sm'
                    onClick={() =>
                      void send(`/exam-rooms/${room.id}/resume`, undefined, t('running.resumed'))
                    }
                  >
                    {t('running.resume')}
                  </Button>
                )}
                {(room.state === 'RUNNING' || room.state === 'PAUSED') && (
                  <>
                    <Button size='sm' variant='outline' onClick={open('extend', room)}>
                      {t('running.extend')}
                    </Button>
                    <Button size='sm' variant='destructive' onClick={open('end', room)}>
                      {t('running.end')}
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={early !== null} onOpenChange={(next) => !next && setEarly(null)}>
        <DialogContent>
          {early && (
            <>
              <DialogHeader>
                <DialogTitle>{t('running.notYet', { name: roomName(early) })}</DialogTitle>
                <DialogDescription>
                  {t('running.opens', {
                    start: when(early.starts_at),
                    time: when(new Date(Date.parse(early.starts_at) - EARLY_MS).toISOString())
                  })}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button onClick={() => setEarly(null)}>{t('running.ok')}</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
      <FormSheet
        open={panel !== null && panel.kind !== 'end'}
        onClose={close}
        title={panel ? t(`running.title.${panel.kind}`, { name }) : ''}
      >
        {panel?.kind === 'start' && <StartPanel room={panel.room} send={send} onClose={close} />}
        {panel?.kind === 'pause' && (
          <ReasonForm
            submit={t('running.pause')}
            onSubmit={async (reason) => {
              const path = `/exam-rooms/${panel.room.id}/pause`;
              if (await send(path, { reason }, t('running.paused'))) close();
            }}
          />
        )}
        {panel?.kind === 'extend' && (
          <ReasonForm
            minutes
            submit={t('running.extend')}
            onSubmit={async (reason, minutes) => {
              const path = `/exam-rooms/${panel.room.id}/extend`;
              if (await send(path, { minutes, reason }, t('running.extended'))) close();
            }}
          />
        )}
      </FormSheet>
      <DeleteSheet
        open={panel?.kind === 'end'}
        onClose={close}
        title={t('running.title.end', { name })}
        message={t('running.confirmEnd')}
        confirmLabel={t('running.end')}
        onDelete={() => send(`/exam-rooms/${panel!.room.id}/end`, undefined, t('running.ended'))}
      />
      <DeleteSheet
        open={abandoning}
        onClose={() => setAbandoning(false)}
        title={t('running.abandon')}
        message={t('running.confirmAbandon')}
        confirmLabel={t('running.abandon')}
        askReason
        onDelete={(reason) => send(`/exams/${exam.id}/abandon`, { reason }, t('running.abandoned'))}
      />
    </section>
  );
}
