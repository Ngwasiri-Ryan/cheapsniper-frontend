'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { filterClass, SearchInput } from '@/components/filters';
import { Icons } from '@/components/icons';
import { ListTable, type Columns } from '@/components/list-table';
import { Metric } from '@/components/metric';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { roomName } from '@/features/exams/format';
import type { Camera, Room } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { address, useCameras } from './use-cameras';

/** The registry: every camera and the room it watches. */
export function CamerasTab({
  rooms,
  adding,
  onAdded
}: {
  rooms: Room[] | undefined;
  adding: boolean;
  onAdded: () => void;
}) {
  const { t } = useTranslation();
  const cameras = useApi<{ items: Camera[] }>('/cameras');
  const [query, setQuery] = useState('');
  const [room, setRoom] = useState('');
  // The "New camera" button lives in the page header.
  const shared = useCameras({ rooms, adding, onClosed: onAdded });
  const all = cameras.data?.items;
  const nameOf = new Map(rooms?.map((r) => [r.id, roomName(r)]));
  const wanted = query.trim().toLowerCase();
  const found = all?.filter(
    (c) =>
      (!room || c.classroom_id === room) &&
      `${c.label} ${address(c)}`.toLowerCase().includes(wanted)
  );
  const count = (test: (c: Camera) => boolean) =>
    all ? all.filter(test).length.toLocaleString() : '—';

  const columns: Columns<Camera> = [
    shared.label,
    {
      id: 'room',
      header: t('rooms.name'),
      cell: ({ row }) => (
        <Link
          href={`/dashboard/rooms/${row.original.classroom_id}`}
          className='text-brand hover:underline'
        >
          {nameOf.get(row.original.classroom_id)}
        </Link>
      )
    },
    ...shared.columns
  ];

  return (
    <div className='flex flex-1 flex-col gap-4'>
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-12'>
        <Metric
          hero
          label={t('cameras.kpi.total')}
          value={count(() => true)}
          context={t('cameras.kpi.rooms', {
            count: new Set(all?.map((c) => c.classroom_id)).size
          })}
          icon={Icons.video}
        />
        <Metric
          label={t('cameras.kpi.online')}
          value={count((c) => c.is_enabled && c.status === 'ONLINE')}
          context={t('cameras.kpi.onlineHelp')}
          icon={Icons.circleCheck}
        />
        <Metric
          label={t('cameras.kpi.attention')}
          value={count((c) => c.is_enabled && (c.status === 'OFFLINE' || c.status === 'DEGRADED'))}
          context={t('cameras.kpi.attentionHelp', {
            count: all?.filter((c) => !c.is_enabled).length ?? 0
          })}
          icon={Icons.warning}
        />
      </div>
      <ListTable
        columns={columns}
        rows={found}
        loading={cameras.loading}
        error={cameras.error}
        onRetry={cameras.reload}
        emptyText={t(query || room ? 'empty.search' : 'empty.registry')}
        toolbar={
          <>
            <SearchInput label={t('cameras.search')} value={query} onChange={setQuery} />
            <NativeSelect
              className={filterClass(Boolean(room))}
              aria-label={t('cameras.roomFilter')}
              value={room}
              onChange={(e) => setRoom(e.target.value)}
            >
              <NativeSelectOption value=''>{t('exams.allRooms')}</NativeSelectOption>
              {rooms?.map((r) => (
                <NativeSelectOption key={r.id} value={r.id}>
                  {roomName(r)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </>
        }
      />
      {shared.sheets}
    </div>
  );
}
