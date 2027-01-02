'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { StatusDot } from '@/components/status-dot';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { Readiness } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { AlertsPanel } from './alerts-panel';
import { AttendancePanel } from './attendance-panel';
import { CameraState, CameraView, type RoomCamera } from './camera-tile';

const isLive = (room: Readiness) => room.state === 'RUNNING' || room.state === 'PAUSED';

/** The room, asked again every few seconds, so that a camera that drops is seen to drop. */
function useRoom() {
  const { examRoomId } = useParams<{ examRoomId: string }>();
  const room = useApi<Readiness>(`/exam-rooms/${examRoomId}/readiness`, true, 3000);
  return { examRoomId, ...room };
}

function RoomPage({
  children
}: {
  children: (room: Readiness, examRoomId: string) => React.ReactNode;
}) {
  const { t } = useTranslation();
  const { data, error, reload, examRoomId } = useRoom();
  return (
    <Page
      roles={['OFFICER', 'INVIGILATOR']}
      title={data ? `${data.course_code} · ${data.room}` : t('live.heading')}
      description={data && t('running.until', { time: when(data.ends_at) })}
      action={
        data && (
          <Link
            href={`/dashboard/exams/${data.exam_id}`}
            className={buttonVariants({ variant: 'outline' })}
          >
            {t('live.back')}
          </Link>
        )
      }
    >
      {error ? (
        <LoadError error={error} onRetry={reload} />
      ) : !data ? (
        <Skeleton className='h-64 w-full' />
      ) : !isLive(data) ? (
        <div className='flex flex-col gap-4'>
          <p className='text-muted-foreground text-sm'>{t('live.notRunning')}</p>
          {/* The record of who came stays after the room has ended. */}
          {/* What was observed still has to be dealt with, too. */}
          {data.state === 'ENDED' && (
            <>
              <AlertsPanel examRoomId={examRoomId} running={false} />
              <AttendancePanel examRoomId={examRoomId} running={false} />
            </>
          )}
        </div>
      ) : (
        <div className='flex flex-col gap-4'>
          <StatusDot
            tone={data.state === 'RUNNING' ? 'good' : 'wait'}
            className='text-sm font-medium'
          >
            {t(`running.states.${data.state}`)}
          </StatusDot>
          {children(data, examRoomId)}
        </div>
      )}
    </Page>
  );
}

/** SCR-04: every camera of a running room. */
export function LiveScreen() {
  const { t } = useTranslation();
  return (
    <RoomPage>
      {(room, examRoomId) => (
        <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]'>
          {room.cameras.length === 0 ? (
            <p className='text-muted-foreground text-sm'>{t('running.noCameras')}</p>
          ) : (
            <div className='grid content-start gap-4 lg:grid-cols-2'>
              {room.cameras.map((camera) => (
                <Card key={camera.id} role='group' aria-label={camera.label}>
                  <CardHeader>
                    <CardTitle>{camera.label}</CardTitle>
                    <CardAction>
                      <CameraState camera={camera} />
                    </CardAction>
                  </CardHeader>
                  <CardContent className='flex flex-col items-start gap-3'>
                    <div className='w-full'>
                      <CameraView camera={camera} />
                    </div>
                    <Link
                      href={`/dashboard/live/${examRoomId}/camera/${camera.id}`}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      {t('live.enlarge')}
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          <AlertsPanel examRoomId={examRoomId} running />
          <div className='xl:col-span-2'>
            <AttendancePanel examRoomId={examRoomId} running />
          </div>
        </div>
      )}
    </RoomPage>
  );
}

function Focus({ camera }: { camera: RoomCamera }) {
  const { t } = useTranslation();
  const [hold, setHold] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  // Said to the second, and kept to one change a second.
  const seen = useCallback(() => setLast(new Date().toLocaleTimeString()), []);
  return (
    <div className='flex max-w-5xl flex-col gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-base font-medium'>{camera.label}</h2>
        <CameraState camera={camera} />
      </div>
      <CameraView camera={camera} hold={hold} onPicture={seen} />
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p className='text-muted-foreground text-sm'>
          {last && t(hold ? 'live.heldAt' : 'live.lastPicture', { time: last })}
        </p>
        <Button size='sm' variant='outline' onClick={() => setHold(!hold)}>
          {t(hold ? 'live.goLive' : 'live.hold')}
        </Button>
      </div>
    </div>
  );
}

/** SCR-05: one camera, large. */
export function CameraFocusScreen() {
  const { t } = useTranslation();
  const { cameraId } = useParams<{ cameraId: string }>();
  return (
    <RoomPage>
      {(room) => {
        const camera = room.cameras.find((c) => c.id === cameraId);
        return camera ? (
          <Focus camera={camera} />
        ) : (
          <p className='text-muted-foreground text-sm'>{t('live.noCamera')}</p>
        );
      }}
    </RoomPage>
  );
}
