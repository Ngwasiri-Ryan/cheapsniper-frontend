'use client';

import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { StatusDot } from '@/components/status-dot';
import type { Readiness } from '@/lib/api-types';
import { cn } from '@/lib/utils';
import { LivePicture } from './live-picture';

export type RoomCamera = Readiness['cameras'][number];

export const CAMERA_TONE = {
  UNKNOWN: 'off',
  ONLINE: 'good',
  DEGRADED: 'wait',
  OFFLINE: 'bad'
} as const;

export function CameraState({ camera }: { camera: RoomCamera }) {
  const { t } = useTranslation();
  return (
    <StatusDot tone={CAMERA_TONE[camera.status]}>
      {t(`running.camera.${camera.degraded_reason ?? camera.status}`)}
    </StatusDot>
  );
}

/** The picture while the camera gives one; otherwise what is wrong, in its place. */
export function CameraView({
  camera,
  hold,
  onPicture,
  className
}: {
  camera: RoomCamera;
  hold?: boolean;
  onPicture?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  if (camera.status !== 'ONLINE' && camera.status !== 'DEGRADED') {
    return (
      <div
        className={cn(
          'bg-muted text-muted-foreground flex aspect-video flex-col items-center justify-center gap-2 rounded-md p-4 text-center text-sm',
          className
        )}
      >
        <Icons.warning className='size-5' />
        {t(camera.status === 'UNKNOWN' ? 'live.waiting' : 'live.offline')}
      </div>
    );
  }
  return (
    <div className='flex flex-col gap-2'>
      {camera.degraded_reason && (
        <p role='alert' className='text-destructive flex items-center gap-2 text-sm'>
          <Icons.warning className='size-4 shrink-0' />
          {t(`live.warning.${camera.degraded_reason}`)}
        </p>
      )}
      <LivePicture
        cameraId={camera.id}
        label={camera.label}
        hold={hold}
        onPicture={onPicture}
        className={className}
      />
    </div>
  );
}
