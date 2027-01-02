'use client';

import Link from 'next/link';
import { useQueryState } from 'nuqs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DeleteSheet } from '@/components/delete-sheet';
import { SearchInput } from '@/components/filters';
import { FormSheet } from '@/components/form-sheet';
import { Icons } from '@/components/icons';
import { ListTable, type Columns } from '@/components/list-table';
import { KpiRow } from '@/components/kpi';
import { RowButtons } from '@/components/row-buttons';
import { StatusDot } from '@/components/status-dot';
import { api } from '@/lib/api';
import type { Room, RoomFigures } from '@/lib/api-types';
import type { ApiError } from '@/lib/api';
import { ifMatch, useApi, useCreate, useRun } from '@/lib/queries';
import { roomName } from '@/features/exams/format';
import { RoomForm } from './room-form';
import { roomKpis } from './kpis';

export function RoomsTab({
  rooms,
  loading,
  error,
  reload,
  adding,
  onAdded
}: {
  rooms: Room[] | undefined;
  loading: boolean;
  error: ApiError | null;
  reload: () => void;
  /** The "New room" button lives in the page header. */
  adding: boolean;
  onAdded: () => void;
}) {
  const { t } = useTranslation();
  const run = useRun();
  const create = useCreate();
  // A graph links here with the room or building it counted.
  const [wanted, setWanted] = useQueryState('q');
  const query = wanted ?? '';
  const setQuery = (value: string) => void setWanted(value || null);
  const figures = useApi<RoomFigures>('/summary/rooms', true, 30000).data;
  const [edited, setEdited] = useState<Room | null>(null);
  const [doomed, setDoomed] = useState<Room | null>(null);

  const change = (target: Room, body: object) =>
    run(() =>
      api(`/classrooms/${target.id}`, { method: 'PATCH', body, headers: ifMatch(target.version) })
    );
  const close = () => {
    setEdited(null);
    onAdded();
  };

  const found = rooms?.filter((room) =>
    roomName(room).toLowerCase().includes(query.trim().toLowerCase())
  );
  const columns: Columns<Room> = [
    { id: 'building', header: t('rooms.building'), cell: ({ row }) => row.original.building },
    { id: 'name', header: t('rooms.name'), cell: ({ row }) => row.original.name },
    { id: 'capacity', header: t('rooms.capacity'), cell: ({ row }) => row.original.capacity },
    {
      id: 'cameras',
      header: t('rooms.cameras'),
      cell: ({ row }) => (
        <Link href={`/dashboard/rooms/${row.original.id}`} className='text-brand hover:underline'>
          {t('rooms.cameraCount', { count: row.original.camera_count })}
        </Link>
      )
    },
    {
      id: 'status',
      header: t('rooms.status'),
      cell: ({ row }) => (
        <StatusDot tone={row.original.is_active ? 'good' : 'off'}>
          {t(row.original.is_active ? 'rooms.active' : 'rooms.inactive')}
        </StatusDot>
      )
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row: { original: room } }) => (
        <RowButtons
          name={roomName(room)}
          edit={{ onClick: () => setEdited(room) }}
          remove={{ onClick: () => setDoomed(room) }}
          more={[
            {
              label: t(room.is_active ? 'rooms.close' : 'rooms.open'),
              onClick: () => void change(room, { is_active: !room.is_active })
            }
          ]}
        />
      )
    }
  ];

  return (
    <div className='flex flex-1 flex-col gap-4'>
      <KpiRow
        items={roomKpis(
          figures,
          ['rooms', 'active', 'seats', 'buildings', 'without_camera', 'booked_week'],
          t
        )}
      />
      <ListTable
        numbered
        columns={columns}
        rows={found}
        loading={loading}
        error={error}
        onRetry={reload}
        emptyText={t(query ? 'empty.search' : 'empty.rooms')}
        toolbar={<SearchInput label={t('rooms.search')} value={query} onChange={setQuery} />}
      />
      <FormSheet
        open={adding || edited !== null}
        onClose={close}
        title={edited ? t('rooms.edit', { name: edited.name }) : t('rooms.new')}
      >
        <RoomForm
          initial={edited ?? undefined}
          submitLabel={edited ? t('common.save') : t('rooms.add')}
          onSubmit={async (values) => {
            const saved = edited
              ? await change(edited, values)
              : await run(() => create('/classrooms', values));
            if (saved) close();
          }}
        />
      </FormSheet>
      <DeleteSheet
        open={doomed !== null}
        onClose={() => setDoomed(null)}
        title={t('common.deleteName', { name: doomed ? roomName(doomed) : '' })}
        message={t('rooms.confirmDelete', { name: doomed ? roomName(doomed) : '' })}
        onDelete={() => run(() => api(`/classrooms/${doomed!.id}`, { method: 'DELETE' }))}
      />
    </div>
  );
}
