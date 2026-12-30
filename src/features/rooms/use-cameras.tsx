'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DeleteSheet } from '@/components/delete-sheet';
import { FormSheet } from '@/components/form-sheet';
import type { Columns } from '@/components/list-table';
import { RowButtons } from '@/components/row-buttons';
import type { RowAction } from '@/components/row-actions';
import { StatusDot } from '@/components/status-dot';
import { api } from '@/lib/api';
import type { Camera, Room } from '@/lib/api-types';
import { ifMatch, useCreate, useRun } from '@/lib/queries';
import { CameraForm } from './camera-form';

const TONE = { UNKNOWN: 'off', ONLINE: 'good', DEGRADED: 'wait', OFFLINE: 'bad' } as const;

export const address = (camera: Camera) =>
  `${camera.protocol.toLowerCase()}://${camera.host}:${camera.port}${camera.path}`;

/**
 * What the registry and a room's own camera page share: the columns, adding, editing and
 * deleting. `rooms` lets a camera be placed or moved; without it, new ones go to `roomId`.
 */
export function useCameras({
  rooms,
  roomId,
  more,
  adding = false,
  onClosed
}: {
  rooms?: Room[];
  roomId?: string;
  more?: (camera: Camera) => RowAction[];
  /** Opens the panel for a new camera from outside. */
  adding?: boolean;
  onClosed?: () => void;
}) {
  const { t } = useTranslation();
  const run = useRun();
  const create = useCreate();
  // null is closed, 'new' adds, a camera edits it.
  const [editing, setEditing] = useState<Camera | 'new' | null>(null);
  const [doomed, setDoomed] = useState<Camera | null>(null);
  const camera = editing === 'new' || editing === null ? undefined : editing;
  const close = () => {
    setEditing(null);
    onClosed?.();
  };

  const change = (target: Camera, body: object) =>
    run(() =>
      api(`/cameras/${target.id}`, { method: 'PATCH', body, headers: ifMatch(target.version) })
    );

  const label: Columns<Camera>[number] = {
    id: 'label',
    header: t('cameras.label'),
    cell: ({ row }) => row.original.label
  };
  const columns: Columns<Camera> = [
    {
      id: 'address',
      header: t('cameras.host'),
      cell: ({ row }) => <code className='text-[0.8125rem]'>{address(row.original)}</code>
    },
    {
      id: 'status',
      header: t('rooms.status'),
      cell: ({ row: { original: c } }) => (
        <StatusDot tone={c.is_enabled ? TONE[c.status] : 'off'}>
          {t(c.is_enabled ? `cameras.status.${c.status}` : 'cameras.disabled')}
        </StatusDot>
      )
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row: { original: c } }) => (
        <RowButtons
          name={c.label}
          edit={{ onClick: () => setEditing(c) }}
          remove={{ onClick: () => setDoomed(c) }}
          more={[
            ...(more?.(c) ?? []),
            {
              label: t(c.is_enabled ? 'cameras.disable' : 'cameras.enable'),
              onClick: () => void change(c, { is_enabled: !c.is_enabled })
            }
          ]}
        />
      )
    }
  ];

  const sheets = (
    <>
      <FormSheet
        open={adding || editing !== null}
        onClose={close}
        title={camera ? t('cameras.edit', { name: camera.label }) : t('cameras.new')}
      >
        <CameraForm
          camera={camera}
          rooms={rooms}
          submitLabel={camera ? t('common.save') : t('cameras.add')}
          onSubmit={async (values) => {
            const saved = camera
              ? await change(camera, values)
              : await run(() => create('/cameras', { classroom_id: roomId, ...values }));
            if (saved) close();
          }}
        />
      </FormSheet>
      <DeleteSheet
        open={doomed !== null}
        onClose={() => setDoomed(null)}
        title={t('common.deleteName', { name: doomed?.label })}
        message={t('cameras.confirmDelete', { name: doomed?.label })}
        onDelete={() => run(() => api(`/cameras/${doomed!.id}`, { method: 'DELETE' }))}
      />
    </>
  );

  return { label, columns, sheets, add: () => setEditing('new') };
}
