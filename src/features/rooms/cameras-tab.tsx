'use client';

import Link from 'next/link';
import { useQueryState } from 'nuqs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DrillBar } from '@/components/drill-bar';
import { filterClass, SearchInput } from '@/components/filters';
import { Icons } from '@/components/icons';
import { ListTable, type Columns } from '@/components/list-table';
import { KpiRow } from '@/components/kpi';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { roomName } from '@/features/exams/format';
import type { Camera, Room, RoomFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { roomKpis } from './kpis';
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
  const figures = useApi<RoomFigures>('/summary/rooms', true, 30000).data;
  const [room, setRoom] = useState('');
  // A graph links here with the state it counted; 'disabled' is a camera switched off.
  const [status, setStatus] = useQueryState('status');
  // The "New camera" button lives in the page header.
  const shared = useCameras({ rooms, adding, onClosed: onAdded });
  const all = cameras.data?.items;
  const nameOf = new Map(rooms?.map((r) => [r.id, roomName(r)]));
  const wanted = query.trim().toLowerCase();
  const found = all?.filter(
    (c) =>
      (!room || c.classroom_id === room) &&
      (!status || (status === 'disabled' ? !c.is_enabled : c.is_enabled && c.status === status)) &&
      `${c.label} ${address(c)}`.toLowerCase().includes(wanted)
  );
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
      <KpiRow
        items={roomKpis(
          figures,
          ['cameras', 'online', 'degraded', 'offline', 'disabled', 'unknown'],
          t
        )}
      />
      {status && (
        <DrillBar
          label={status === 'disabled' ? t('cameras.disabled') : t(`cameras.status.${status}`)}
          onClear={() => void setStatus(null)}
        />
      )}
      <ListTable
        numbered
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
