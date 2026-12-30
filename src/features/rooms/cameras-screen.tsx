'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { ListTable } from '@/components/list-table';
import { Page } from '@/components/page';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import type { Camera, CameraTest } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi, useRun } from '@/lib/queries';
import { useCameras } from './use-cameras';

/** SCR-13. A picture can be had only in setup mode, and each one is audited. */
export function CamerasScreen() {
  const { t } = useTranslation();
  const { roomId } = useParams<{ roomId: string }>();
  const cameras = useApi<{ items: Camera[] }>(
    `/cameras?classroom_id=${encodeURIComponent(roomId)}`
  );
  const run = useRun();
  const [until, setUntil] = useState('');
  const [seen, setSeen] = useState<(CameraTest & { camera: Camera; taken: number }) | null>(null);

  const setupMode = () =>
    run(async () => {
      const answer = await api<{ expires_at: string }>(`/classrooms/${roomId}/setup-mode`, {
        method: 'POST'
      });
      setUntil(answer.expires_at);
    });

  const test = (target: Camera) =>
    run(async () => {
      const answer = await api<CameraTest>(`/cameras/${target.id}/test`, { method: 'POST' });
      setSeen({ ...answer, camera: target, taken: Date.now() });
    });

  const shared = useCameras({
    roomId,
    more: (camera) => [{ label: t('cameras.test'), onClick: () => void test(camera) }]
  });

  return (
    <Page
      roles={['ADMIN']}
      title={t('cameras.heading')}
      description={t('cameras.description')}
      action={
        <>
          <Link href='/dashboard/rooms' className={buttonVariants({ variant: 'ghost' })}>
            {t('cameras.back')}
          </Link>
          <Button variant='outline' onClick={() => void setupMode()}>
            {t('cameras.setupMode')}
          </Button>
          <Button onClick={shared.add}>
            <Icons.add /> {t('cameras.new')}
          </Button>
        </>
      }
    >
      <p className='text-muted-foreground mb-4 text-sm' role='status'>
        {until ? t('cameras.setupUntil', { time: when(until) }) : t('cameras.setupHelp')}
      </p>
      <ListTable
        columns={[shared.label, ...shared.columns]}
        rows={cameras.data?.items}
        loading={cameras.loading}
        error={cameras.error}
        onRetry={cameras.reload}
        emptyText={t('empty.cameras')}
      />
      {shared.sheets}
      <Dialog open={seen !== null} onOpenChange={(open) => !open && setSeen(null)}>
        <DialogContent className='sm:max-w-2xl'>
          {seen && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {t('cameras.working', {
                    name: seen.camera.label,
                    width: seen.width,
                    height: seen.height
                  })}
                </DialogTitle>
              </DialogHeader>
              {/* Needs the session cookie, so it cannot go through next/image. */}
              {/* oxlint-disable-next-line nextjs/no-img-element */}
              <img
                src={`/api/v1/cameras/${seen.camera.id}/snapshot?taken=${seen.taken}`}
                alt={t('cameras.picture', { name: seen.camera.label })}
                className='bg-muted w-full rounded-lg'
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </Page>
  );
}
