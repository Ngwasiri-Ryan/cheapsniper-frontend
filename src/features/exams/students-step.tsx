'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchInput } from '@/components/filters';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { PersonName } from '@/components/person-name';
import { RowButtons } from '@/components/row-buttons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { Enrolment, Exam, Page, Student } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { toast } from 'sonner';
import { CheckRow } from './check-row';
import { EnrolmentSheets, type Seat } from './enrolment-sheets';
import { roomName } from './format';
import type { Save } from './use-exam-saver';

type Placed = { student_id: string; exam_room_id: string; seat_id: string | null };

export function StudentsStep({ exam, save, saving }: { exam: Exam; save: Save; saving: boolean }) {
  const { t } = useTranslation();
  const enrolled = useApi<Page<Enrolment>>(`/exams/${exam.id}/enrolments?limit=2000`);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Seat | null>(null);
  const [removing, setRemoving] = useState<Seat | null>(null);
  const [draft, setDraft] = useState<Placed[] | null>(null);
  const [target, setTarget] = useState(exam.rooms[0]?.id ?? '');
  const cursor = useCursor();
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (query) params.set('q', query);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const found = useApi<Page<Student>>(`/students?${params}`);

  if (!exam.rooms.length) return <p>{t('wizard.roomsFirst')}</p>;

  const rows = enrolled.data?.items;
  const current: Placed[] =
    (saving && draft) ||
    (rows ?? []).map(({ student_id, exam_room_id, seat_id }) => ({
      student_id,
      exam_room_id,
      seat_id
    }));
  const already = new Set(current.map((c) => c.student_id));
  const shown = found.data?.items ?? [];
  const room = exam.rooms.some((r) => r.id === target) ? target : exam.rooms[0]!.id;

  const put = (items: Placed[]) => {
    setDraft(items);
    void save('PUT', `/exams/${exam.id}/enrolments`, { items });
  };
  const add = (ids: string[]) =>
    put([
      ...current,
      ...ids.map((student_id) => ({ student_id, exam_room_id: room, seat_id: null }))
    ]);
  const toggle = (id: string) =>
    already.has(id) ? put(current.filter((c) => c.student_id !== id)) : add([id]);

  /** Fills the rooms one seat at a time, so that each gets its share. */
  function split() {
    const left = exam.rooms.map((r) => ({ id: r.id, free: r.capacity, items: [] as string[] }));
    for (const { student_id } of current) {
      const next = left
        .filter((r) => r.free > 0)
        .sort((a, b) => a.items.length - b.items.length)[0];
      if (!next) return toast.error(t('errors.capacity_exceeded'));
      next.items.push(student_id);
      next.free -= 1;
    }
    put(
      left.flatMap((r) =>
        r.items.map((student_id) => ({ student_id, exam_room_id: r.id, seat_id: null }))
      )
    );
  }

  const columns: Columns<Enrolment> = [
    {
      id: 'name',
      header: t('students.fullName'),
      cell: ({ row }) => (
        <span className='flex flex-col'>
          <PersonName name={row.original.full_name} />
          <span className='text-muted-foreground text-xs'>{row.original.matricule}</span>
        </span>
      )
    },
    {
      id: 'room',
      header: t('rooms.name'),
      cell: ({ row }) => exam.rooms.filter((r) => r.id === row.original.exam_room_id).map(roomName)
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row: { original: s } }) => {
        const seat = { examId: exam.id, studentId: s.student_id, name: s.full_name };
        return (
          <RowButtons
            name={s.full_name}
            edit={{ onClick: () => setEditing(seat) }}
            remove={{ onClick: () => setRemoving(seat) }}
          />
        );
      }
    }
  ];

  return (
    <div className='grid items-start gap-4 lg:grid-cols-2'>
      <Card>
        <CardHeader>
          <CardTitle>{t('wizard.addStudents')}</CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col gap-3'>
          <Label className='flex flex-col items-start gap-2'>
            {t('wizard.intoRoom')}
            <NativeSelect value={room} onChange={(e) => setTarget(e.target.value)}>
              {exam.rooms.map((r) => (
                <NativeSelectOption key={r.id} value={r.id}>
                  {roomName(r)} ({r.student_count}/{r.capacity})
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Label>
          <SearchInput
            label={t('students.search')}
            value={query}
            onChange={(value) => {
              setQuery(value);
              cursor.reset();
            }}
          />
          {!shown.length && !found.loading && (
            <p className='text-muted-foreground text-sm'>
              {t(query ? 'empty.search' : 'empty.candidates')}
            </p>
          )}
          <div className='flex max-h-96 flex-col items-start overflow-y-auto'>
            {shown.map((student) => (
              <CheckRow
                key={student.id}
                checked={already.has(student.id)}
                onChange={() => toggle(student.id)}
              >
                {student.matricule} {student.full_name} (
                {t(`students.status.${student.consent_status}`)})
              </CheckRow>
            ))}
          </div>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <Button
              variant='outline'
              disabled={shown.every((s) => already.has(s.id))}
              onClick={() => add(shown.filter((s) => !already.has(s.id)).map((s) => s.id))}
            >
              {t('wizard.addShown')}
            </Button>
            <div className='flex gap-2'>
              <Button
                size='sm'
                variant='ghost'
                disabled={cursor.page === 1}
                onClick={cursor.previous}
              >
                {t('common.previous')}
              </Button>
              <Button
                size='sm'
                variant='ghost'
                disabled={!found.data?.next_cursor}
                onClick={() => cursor.next(found.data!.next_cursor!)}
              >
                {t('common.next')}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <div className='flex min-w-0 flex-col gap-3'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <h2 className='text-base font-medium'>
            {t('wizard.enrolled', { count: current.length })}
          </h2>
          {exam.rooms.length > 1 && current.length > 0 && (
            <Button size='sm' variant='outline' onClick={split}>
              {t('wizard.split')}
            </Button>
          )}
        </div>
        {exam.without_consent > 0 && (
          <p className='text-muted-foreground text-sm'>
            {t('wizard.noConsent', { count: exam.without_consent })}
          </p>
        )}
        <ListTable
          columns={columns}
          rows={rows}
          loading={enrolled.loading}
          error={enrolled.error}
          onRetry={enrolled.reload}
          emptyText={t('empty.enrolled')}
          fit
        />
      </div>
      <EnrolmentSheets
        editing={editing}
        removing={removing}
        onClose={() => {
          setEditing(null);
          setRemoving(null);
        }}
      />
    </div>
  );
}
