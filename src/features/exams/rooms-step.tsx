'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchInput } from '@/components/filters';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { Exam, Room } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { toggled } from './check-row';
import { roomName } from './format';
import type { Save } from './use-exam-saver';

export function RoomsStep({ exam, save, saving }: { exam: Exam; save: Save; saving: boolean }) {
  const { t } = useTranslation();
  const rooms = useApi<{ items: Room[] }>('/classrooms?active=true');
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const [query, setQuery] = useState('');
  const [dropping, setDropping] = useState<string | null>(null);
  const chosen = (saving && draft) || new Set(exam.rooms.map((r) => r.classroom_id));

  const put = (next: Set<string>) => {
    setDraft(next);
    setDropping(null);
    void save('PUT', `/exams/${exam.id}/rooms`, { classroom_ids: [...next] });
  };
  const toggle = (id: string) => {
    const holds = exam.rooms.some((r) => r.classroom_id === id && r.student_count > 0);
    // Removing a room with students in it takes them out too, so that is asked first.
    if (chosen.has(id) && holds) setDropping(id);
    else put(toggled(chosen, id));
  };

  const all = rooms.data?.items ?? [];
  const shown = all.filter((r) => roomName(r).toLowerCase().includes(query.trim().toLowerCase()));
  const seats = all.filter((r) => chosen.has(r.id)).reduce((sum, r) => sum + r.capacity, 0);

  return (
    <div className='flex flex-col gap-4'>
      {rooms.error && <LoadError error={rooms.error} onRetry={rooms.reload} />}
      {rooms.data?.items.length === 0 && (
        <p className='text-muted-foreground text-sm'>{t('empty.activeRooms')}</p>
      )}
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <SearchInput label={t('rooms.search')} value={query} onChange={setQuery} />
        <p className='text-sm font-medium'>
          {t('wizard.roomTotal', { rooms: chosen.size, seats })}
        </p>
      </div>
      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-3'>
        {shown.map((room) => (
          <div
            key={room.id}
            className={cn(
              'rounded-xl border transition-colors',
              chosen.has(room.id) ? 'border-brand bg-brand/10' : 'border-border hover:bg-muted/50'
            )}
          >
            <Label className='flex cursor-pointer items-start gap-3 p-4 font-normal'>
              <Checkbox checked={chosen.has(room.id)} onCheckedChange={() => toggle(room.id)} />
              <span className='flex flex-col gap-1'>
                <span className='font-medium'>{roomName(room)}</span>
                <span className='text-muted-foreground text-xs'>
                  {t('wizard.seats', { count: room.capacity })} ·{' '}
                  {t('rooms.cameraCount', { count: room.camera_count })}
                </span>
              </span>
            </Label>
            {dropping === room.id && (
              <div role='alert' className='flex flex-col gap-2 border-t px-4 py-3 text-sm'>
                <p>{t('wizard.confirmDropRoom')}</p>
                <div className='flex gap-2'>
                  <Button
                    size='sm'
                    variant='destructive'
                    onClick={() => put(toggled(chosen, room.id))}
                  >
                    {t('wizard.dropRoom')}
                  </Button>
                  <Button size='sm' variant='ghost' onClick={() => setDropping(null)}>
                    {t('wizard.keepRoom')}
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
