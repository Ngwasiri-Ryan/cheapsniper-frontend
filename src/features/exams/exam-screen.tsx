'use client';

import { PersonName } from '@/components/person-name';
import { Proportion } from '@/components/proportion';
import { filterClass, SearchInput } from '@/components/filters';
import { StatusDot } from '@/components/status-dot';
import { CONSENT_TONE } from '@/features/students/tones';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FormSheet } from '@/components/form-sheet';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { useConfirm } from '@/components/use-confirm';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import type { Enrolment, Exam, ExamRoom, Page as ApiPage, User } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { ifMatch, useApi, useRun } from '@/lib/queries';
import { isPlanning, roomName, STATE_TONE } from './format';
import { DeleteSheet } from '@/components/delete-sheet';
import { RowButtons } from '@/components/row-buttons';
import { EnrolmentSheets, type Seat } from './enrolment-sheets';
import { RoomStaff } from './invigilators-step';
import { RoomControl } from './room-control';
import { useExamSaver } from './use-exam-saver';
import { KpiRow } from '@/components/kpi';
import { Icons } from '@/components/icons';
import { canPlan } from './use-exam-actions';

function ExamStudents({ exam, planner }: { exam: Exam; planner: boolean }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<Seat | null>(null);
  const [removing, setRemoving] = useState<Seat | null>(null);
  const open = !['CLOSED', 'CANCELLED', 'ABANDONED'].includes(exam.state);
  const [query, setQuery] = useState('');
  const [room, setRoom] = useState('');
  const cursor = useCursor();
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (query) params.set('q', query);
  if (room) params.set('room', room);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const students = useApi<ApiPage<Enrolment>>(`/exams/${exam.id}/enrolments?${params}`);

  const columns: Columns<Enrolment> = [
    { id: 'matricule', header: t('students.matricule'), cell: ({ row }) => row.original.matricule },
    {
      id: 'name',
      header: t('students.fullName'),
      cell: ({ row }) => <PersonName name={row.original.full_name} />
    },
    {
      id: 'consent',
      header: t('students.consent'),
      cell: ({ row }) => (
        <StatusDot tone={CONSENT_TONE[row.original.consent_status]}>
          {t(`students.status.${row.original.consent_status}`)}
        </StatusDot>
      )
    },
    {
      id: 'room',
      header: t('rooms.name'),
      cell: ({ row }) => exam.rooms.filter((r) => r.id === row.original.exam_room_id).map(roomName)
    },
    {
      id: 'accommodation',
      header: t('accommodation.heading'),
      cell: ({ row }) => {
        const set = row.original.accommodation;
        if (!set) return null;
        return [
          set.extra_min > 0 && t('accommodation.extraShort', { count: set.extra_min }),
          ...set.suppressed_types.map((type) =>
            t('accommodation.offShort', { name: t(`rules.${type}`) })
          ),
          ...set.allowed_items
        ]
          .filter(Boolean)
          .join(', ');
      }
    },
    ...(planner
      ? ([
          {
            id: 'actions',
            header: '',
            cell: ({ row: { original: s } }) => {
              const seat = { examId: exam.id, studentId: s.student_id, name: s.full_name };
              return (
                <RowButtons
                  name={s.full_name}
                  edit={{
                    onClick: () => setEditing(seat),
                    blocked: open ? undefined : t('errors.exam_locked')
                  }}
                  remove={{
                    onClick: () => setRemoving(seat),
                    blocked: isPlanning(exam.state) ? undefined : t('errors.exam_locked')
                  }}
                />
              );
            }
          }
        ] as Columns<Enrolment>)
      : [])
  ];

  return (
    <>
      <ListTable
        columns={columns}
        rows={students.data?.items}
        loading={students.loading}
        error={students.error}
        onRetry={students.reload}
        cursor={cursor}
        nextCursor={students.data?.next_cursor}
        emptyText={t(query || room ? 'empty.search' : 'empty.enrolled')}
        toolbar={
          <>
            <SearchInput
              label={t('students.search')}
              value={query}
              onChange={(value) => {
                setQuery(value);
                cursor.reset();
              }}
            />
            <NativeSelect
              className={filterClass(Boolean(room))}
              aria-label={t('rooms.name')}
              value={room}
              onChange={(e) => {
                setRoom(e.target.value);
                cursor.reset();
              }}
            >
              <NativeSelectOption value=''>{t('exams.allRooms')}</NativeSelectOption>
              {exam.rooms.map((r) => (
                <NativeSelectOption key={r.id} value={r.id}>
                  {roomName(r)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </>
        }
      />
      <EnrolmentSheets
        editing={editing}
        removing={removing}
        onClose={() => {
          setEditing(null);
          setRemoving(null);
        }}
      />
    </>
  );
}

function ExamRooms({ exam, planner }: { exam: Exam; planner: boolean }) {
  const { t } = useTranslation();
  const run = useRun();
  const [editingId, setEditing] = useState<string | null>(null);
  const editing = exam.rooms.find((r) => r.id === editingId) ?? null;
  const saver = useExamSaver(exam);
  const [removing, setRemoving] = useState<ExamRoom | null>(null);
  // Who watches may still change while the exam runs (FR-409).
  const staffed = isPlanning(exam.state) || exam.state === 'RUNNING';
  const people = useApi<ApiPage<User>>('/users?role=INVIGILATOR&limit=200', planner);
  const invigilators =
    people.data?.items.filter((u) =>
      u.roles.some((r) => r.role === 'INVIGILATOR' && r.status === 'ACTIVE')
    ) ?? [];
  const columns: Columns<ExamRoom> = [
    { id: 'room', header: t('exams.table.room'), cell: ({ row }) => roomName(row.original) },
    {
      id: 'students',
      header: t('exams.table.students'),
      cell: ({ row }) => (
        <Proportion value={row.original.student_count} total={row.original.capacity} />
      )
    },
    {
      id: 'cameras',
      header: t('exams.table.cameras'),
      cell: ({ row }) => row.original.camera_count
    },
    {
      id: 'invigilators',
      header: t('exams.table.invigilators'),
      cell: ({ row }) => row.original.invigilators.map((p) => p.full_name).join(', ')
    },
    { id: 'ends', header: t('exams.table.ends'), cell: ({ row }) => when(row.original.ends_at) },
    ...(planner
      ? ([
          {
            id: 'actions',
            header: '',
            cell: ({ row: { original: room } }) => (
              <RowButtons
                name={roomName(room)}
                edit={{
                  onClick: () => setEditing(room.id),
                  blocked: staffed ? undefined : t('errors.exam_locked')
                }}
                remove={{
                  onClick: () => setRemoving(room),
                  blocked: isPlanning(exam.state) ? undefined : t('errors.exam_locked')
                }}
              />
            )
          }
        ] as Columns<ExamRoom>)
      : [])
  ];
  return (
    <>
      <ListTable
        columns={columns}
        rows={exam.rooms}
        loading={false}
        error={null}
        onRetry={() => {}}
        fit
      />
      <FormSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={t('common.editName', { name: editing ? roomName(editing) : '' })}
      >
        {editing && (
          <div className='flex flex-col gap-3'>
            <RoomStaff room={editing} people={invigilators} {...saver} />
            <p role='status' className='text-muted-foreground text-sm'>
              {t(saver.saving ? 'wizard.saving' : 'wizard.allSaved')}
            </p>
          </div>
        )}
      </FormSheet>
      <DeleteSheet
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t('wizard.remove', { name: removing ? roomName(removing) : '' })}
        message={t('wizard.confirmDropRoom')}
        onDelete={() =>
          run(() =>
            api(`/exams/${exam.id}/rooms`, {
              method: 'PUT',
              body: {
                classroom_ids: exam.rooms
                  .filter((r) => r.id !== removing!.id)
                  .map((r) => r.classroom_id)
              },
              headers: ifMatch(exam.version)
            })
          )
        }
      />
    </>
  );
}

function ExamFigures({ exam }: { exam: Exam }) {
  const { t } = useTranslation();
  const seats = exam.rooms.reduce((sum, r) => sum + r.capacity, 0);
  const cameras = exam.rooms.reduce((sum, r) => sum + r.camera_count, 0);
  const staff = new Set(exam.rooms.flatMap((r) => r.invigilators.map((p) => p.id))).size;
  return (
    <KpiRow
      items={[
        {
          label: t('exams.students'),
          value: exam.student_count,
          context: t('exams.kpi.seats', { count: seats }),
          icon: Icons.teams
        },
        {
          label: t('exams.rooms'),
          value: exam.rooms.length,
          context: t('exams.kpi.cameras', { count: cameras }),
          icon: Icons.workspace
        },
        {
          label: t('exams.table.invigilators'),
          value: staff,
          context: t('exams.kpi.unstaffed', {
            count: exam.rooms.filter((r) => !r.invigilators.length).length
          }),
          icon: Icons.user
        }
      ]}
    />
  );
}

/** SCR-08 without the readiness panel, which needs cameras that capture (phase 3). */
export function ExamScreen() {
  const { t } = useTranslation();
  const { examId } = useParams<{ examId: string }>();
  const { roles } = useAuth();
  const officer = roles.includes('OFFICER');
  const planner = canPlan(roles);
  const exam = useApi<Exam>(`/exams/${examId}`);
  const run = useRun();
  const { ask, dialog } = useConfirm();
  const [reason, setReason] = useState('');
  const data = exam.data;
  // The list of students is for officers and invigilators only.
  const seesStudents = planner || roles.includes('INVIGILATOR');

  const act = (action: 'schedule' | 'cancel', body?: unknown) =>
    run(() => api(`/exams/${examId}/${action}`, { method: 'POST', body }));

  function cancel(event: FormEvent) {
    event.preventDefault();
    ask(t('exams.confirmCancel'), () => act('cancel', { reason }));
  }

  return (
    <Page
      roles={['ADMIN', 'OFFICER', 'INVIGILATOR']}
      title={data ? `${data.course_code} ${data.course_name}` : t('exams.heading')}
      description={
        data && `${when(data.starts_at)} · ${t('exams.minutes', { count: data.duration_min })}`
      }
      action={
        <>
          <Link href='/dashboard/exams' className={buttonVariants({ variant: 'ghost' })}>
            {t('exams.back')}
          </Link>
          {planner && data && isPlanning(data.state) && (
            <Link href={`/dashboard/exams/${data.id}/edit`} className={buttonVariants()}>
              {t('common.edit')}
            </Link>
          )}
        </>
      }
    >
      {exam.error && <LoadError error={exam.error} onRetry={exam.reload} />}
      {exam.loading && <Skeleton className='h-64 w-full' />}
      {data && (
        <div className='flex flex-1 flex-col gap-4'>
          <div className='flex flex-wrap items-center gap-3'>
            <StatusDot tone={STATE_TONE[data.state]} className='text-sm font-medium'>
              {t(`exams.states.${data.state}`)}
            </StatusDot>
            {officer && data.state === 'DRAFT' && (
              <Button size='sm' onClick={() => void act('schedule')}>
                {t('wizard.schedule')}
              </Button>
            )}
            {data.without_consent > 0 && (
              <span className='text-muted-foreground text-sm'>
                {t('wizard.noConsent', { count: data.without_consent })}
              </span>
            )}
          </div>
          <ExamFigures exam={data} />
          {(officer || roles.includes('INVIGILATOR')) &&
            (data.state === 'SCHEDULED' || data.state === 'RUNNING') && (
              <RoomControl exam={data} officer={officer} />
            )}
          {(officer || roles.includes('INVIGILATOR')) &&
            (data.state === 'ENDED' || data.state === 'UNDER_REVIEW') && (
              <div className='flex flex-wrap gap-2'>
                {data.rooms.map((room) => (
                  <Link
                    key={room.id}
                    href={`/dashboard/live/${room.id}`}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    {t('attendance.record', { room: roomName(room) })}
                  </Link>
                ))}
              </div>
            )}
          <Tabs defaultValue='summary' className='flex flex-1 flex-col gap-4'>
            <TabsList>
              <TabsTrigger value='summary'>{t('exams.rooms')}</TabsTrigger>
              {seesStudents && <TabsTrigger value='students'>{t('exams.students')}</TabsTrigger>}
              <TabsTrigger value='rules'>{t('wizard.detections')}</TabsTrigger>
            </TabsList>
            <TabsContent value='summary' className='flex flex-col gap-4'>
              <ExamRooms exam={data} planner={planner} />
              {officer && isPlanning(data.state) && (
                <form onSubmit={cancel} className='flex flex-wrap items-center gap-3'>
                  <Input
                    aria-label={t('exams.cancelReason')}
                    placeholder={t('exams.cancelReason')}
                    className='max-w-sm'
                    value={reason}
                    required
                    maxLength={200}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <Button type='submit' variant='destructive'>
                    {t('exams.cancelExam')}
                  </Button>
                </form>
              )}
            </TabsContent>
            {seesStudents && (
              <TabsContent value='students' className='flex flex-1 flex-col'>
                <ExamStudents exam={data} planner={planner} />
              </TabsContent>
            )}
            <TabsContent value='rules'>
              <Card className='max-w-xl'>
                <CardHeader>
                  <CardTitle>{t('wizard.detections')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className='divide-border/60 flex flex-col divide-y text-sm'>
                    {data.rules.map((rule) => (
                      <li key={rule.event_type} className='flex justify-between gap-3 py-2'>
                        <span>{t(`rules.${rule.event_type}`)}</span>
                        <StatusDot tone={rule.enabled ? 'good' : 'off'}>
                          {rule.enabled ? t(`wizard.levels.${rule.sensitivity}`) : t('exams.off')}
                        </StatusDot>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}
      {dialog}
    </Page>
  );
}
