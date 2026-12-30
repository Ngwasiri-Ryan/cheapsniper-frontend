'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchInput } from '@/components/filters';
import { LoadError } from '@/components/load-error';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Exam, ExamRoom, Page, User } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { CheckRow, toggled } from './check-row';
import { roomName } from './format';
import type { Save } from './use-exam-saver';

type StaffProps = { room: ExamRoom; people: User[]; save: Save; saving: boolean };

/** Who watches one room. A tick is saved as soon as it is made. */
export function RoomStaff({ room, people, save, saving }: StaffProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const [query, setQuery] = useState('');
  const chosen = (saving && draft) || new Set(room.invigilators.map((p) => p.id));
  const picked = people.filter((p) => chosen.has(p.id));

  const toggle = (id: string) => {
    const next = toggled(chosen, id);
    setDraft(next);
    void save('PUT', `/exam-rooms/${room.id}/invigilators`, { user_ids: [...next] });
  };

  return (
    <Card role='region' aria-label={roomName(room)}>
      <CardHeader>
        <CardTitle>{roomName(room)}</CardTitle>
        <CardDescription>{t('wizard.chosen', { count: picked.length })}</CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-3'>
        {picked.length > 0 && (
          <div className='flex flex-wrap gap-1'>
            {picked.map((person) => (
              <Badge key={person.id} variant='secondary'>
                {person.full_name}
              </Badge>
            ))}
          </div>
        )}
        <SearchInput label={t('users.search')} value={query} onChange={setQuery} />
        <div className='flex max-h-64 flex-col items-start overflow-y-auto'>
          {people
            .filter((p) => p.full_name.toLowerCase().includes(query.trim().toLowerCase()))
            .map((person) => (
              <CheckRow
                key={person.id}
                checked={chosen.has(person.id)}
                onChange={() => toggle(person.id)}
              >
                {person.full_name}
              </CheckRow>
            ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function InvigilatorsStep({
  exam,
  save,
  saving
}: {
  exam: Exam;
  save: Save;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const users = useApi<Page<User>>('/users?role=INVIGILATOR&limit=200');
  if (!exam.rooms.length) return <p>{t('wizard.roomsFirst')}</p>;
  if (users.error) return <LoadError error={users.error} onRetry={users.reload} />;
  if (!users.data) return null;
  const people = users.data.items.filter((u) =>
    u.roles.some((r) => r.role === 'INVIGILATOR' && r.status === 'ACTIVE')
  );
  if (!people.length) return <p>{t('wizard.noInvigilators')}</p>;
  return (
    <div
      className={cn(
        'grid items-start gap-4',
        exam.rooms.length > 1 ? 'lg:grid-cols-2' : 'mx-auto w-full max-w-2xl'
      )}
    >
      {exam.rooms.map((room) => (
        <RoomStaff key={room.id} room={room} people={people} save={save} saving={saving} />
      ))}
    </div>
  );
}
