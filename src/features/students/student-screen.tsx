'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { ListTable, type Columns } from '@/components/list-table';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { RowButtons } from '@/components/row-buttons';
import { StatusDot } from '@/components/status-dot';
import { useConfirm } from '@/components/use-confirm';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { KpiRow } from '@/components/kpi';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-provider';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { EnrolmentSheets, type Seat } from '@/features/exams/enrolment-sheets';
import { isPlanning, STATE_TONE } from '@/features/exams/format';
import type { OneStudentFigures, StudentExam, StudentRecord } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi, useCreate, useRun } from '@/lib/queries';
import { PhotosCard } from './photos-card';
import { AlertsPanel, AttendancePanel, CasesPanel, OverviewPanel } from './student-panels';
import { EditStudent, EraseStudent } from './student-sheets';
import { CONSENT_TONE } from './tones';

/** The accepted front headshot, or initials until there is one. Each look is audited. */
function Portrait({ record }: { record: StudentRecord }) {
  const { t } = useTranslation();
  const front = record.photos.find((p) => p.angle === 'FRONT' && p.status === 'ACCEPTED');
  const frame = 'bg-muted h-28 w-24 shrink-0 rounded-xl border';
  return front ? (
    // The picture needs the session cookie, so it cannot go through next/image.
    // oxlint-disable-next-line nextjs/no-img-element
    <img
      src={`/api/v1/students/${record.id}/photos/${front.id}`}
      alt={t('students.portrait', { name: record.full_name })}
      className={`${frame} object-cover`}
    />
  ) : (
    <span
      aria-hidden
      className={`${frame} text-muted-foreground flex items-center justify-center text-2xl font-semibold`}
    >
      {record.full_name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join('')
        .toUpperCase()}
    </span>
  );
}

function Exams({ record }: { record: StudentRecord }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<Seat | null>(null);
  const [removing, setRemoving] = useState<Seat | null>(null);

  const columns: Columns<StudentExam> = [
    {
      id: 'course',
      header: t('exams.course'),
      cell: ({ row: { original: exam } }) => (
        <Link href={`/dashboard/exams/${exam.id}`} className='font-medium hover:underline'>
          {exam.course_code} {exam.course_name}
        </Link>
      )
    },
    { id: 'starts', header: t('exams.startsAt'), cell: ({ row }) => when(row.original.starts_at) },
    {
      id: 'room',
      header: t('rooms.name'),
      cell: ({ row }) => `${row.original.building} ${row.original.room}`
    },
    {
      id: 'state',
      header: t('exams.state'),
      cell: ({ row }) => (
        <StatusDot tone={STATE_TONE[row.original.state]}>
          {t(`exams.states.${row.original.state}`)}
        </StatusDot>
      )
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row: { original: exam } }) => {
        const seat = { examId: exam.id, studentId: record.id, name: record.full_name };
        const open = !['CLOSED', 'CANCELLED', 'ABANDONED'].includes(exam.state);
        return (
          <RowButtons
            name={exam.course_code}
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
  ];

  return (
    <section className='flex flex-col gap-3'>
      <h2 className='text-base font-medium'>{t('students.exams')}</h2>
      <ListTable
        columns={columns}
        rows={record.exams}
        loading={false}
        error={null}
        onRetry={() => {}}
        emptyText={t('students.noExams')}
        fit
      />
      <EnrolmentSheets
        editing={editing}
        removing={removing}
        onClose={() => {
          setEditing(null);
          setRemoving(null);
        }}
      />
    </section>
  );
}

/** SCR-10: everything held about one student. */
export function StudentScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { studentId } = useParams<{ studentId: string }>();
  const [erased, setErased] = useState(false);
  const student = useApi<StudentRecord>(`/students/${encodeURIComponent(studentId)}`, !erased);
  const run = useRun();
  const create = useCreate();
  const { ask, dialog } = useConfirm();
  const [form, setForm] = useState('0.1');
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const record = student.data;
  const figures = useApi<OneStudentFigures>(
    `/summary/students/${encodeURIComponent(studentId)}`,
    !erased
  ).data;
  const officer = useAuth().roles.includes('OFFICER');

  const consent = (status: 'GRANTED' | 'WITHDRAWN') =>
    run(() => create(`/students/${studentId}/consents`, { status, form_version: form }));

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      title={record ? '' : t('students.record')}
      action={
        <>
          <Link href='/dashboard/students' className={buttonVariants({ variant: 'ghost' })}>
            {t('students.back')}
          </Link>
          {record && (
            <>
              <Button variant='outline' onClick={() => setEditing(true)}>
                <Icons.edit /> {t('common.edit')}
              </Button>
              <Button variant='destructive' onClick={() => setDeleting(true)}>
                <Icons.trash /> {t('common.delete')}
              </Button>
            </>
          )}
        </>
      }
    >
      {student.error && <LoadError error={student.error} onRetry={student.reload} />}
      {student.loading && <Skeleton className='h-64 w-full' />}
      {record && (
        <div className='flex flex-col gap-4'>
          <div className='flex flex-wrap items-center gap-4'>
            <Portrait record={record} />
            <div className='flex min-w-0 flex-col gap-1 text-sm'>
              <div className='flex flex-wrap items-center gap-3'>
                <h1 className='text-2xl font-semibold tracking-tight'>{record.full_name}</h1>
                <StatusDot tone={CONSENT_TONE[record.consent_status]}>
                  {t(`students.status.${record.consent_status}`)}
                </StatusDot>
              </div>
              <span className='text-muted-foreground'>
                {t('students.matricule')}: {record.matricule}
              </span>
              <span className='text-muted-foreground'>{record.programme ?? '—'}</span>
              {record.exams.length > 0 && (
                <span className='flex flex-wrap gap-1.5'>
                  {record.exams.slice(0, 6).map((exam) => (
                    <Link
                      key={exam.id}
                      href={`/dashboard/exams/${exam.id}`}
                      className='hover:bg-muted rounded-full border px-2.5 py-0.5 text-xs'
                    >
                      {exam.course_code}
                    </Link>
                  ))}
                </span>
              )}
            </div>
          </div>
          {figures && (
            <KpiRow
              items={[
                {
                  label: t('students.kpi.attended'),
                  value: t('students.kpi.of', {
                    count: figures.attended,
                    total: figures.expected
                  }),
                  icon: Icons.circleCheck,
                  // A percentage only with enough behind it (BR-27).
                  context:
                    figures.expected >= 10
                      ? `${Math.round((figures.attended / figures.expected) * 100)}%`
                      : t('students.kpi.attendedContext')
                },
                {
                  label: t('students.kpi.late'),
                  context: t('students.kpi.lateHelp'),
                  value: figures.late,
                  icon: Icons.clock
                },
                {
                  label: t('students.kpi.leftEarly'),
                  context: t('students.kpi.leftEarlyHelp'),
                  value: figures.left_early,
                  icon: Icons.logout
                },
                {
                  label: t('menu.alerts'),
                  context: t('students.kpi.alertsHelp'),
                  value: figures.alerts,
                  icon: Icons.notification
                },
                {
                  label: t('menu.cases'),
                  context: t('students.kpi.casesHelp'),
                  value: figures.cases,
                  icon: Icons.post
                },
                {
                  label: t('students.photosAdded'),
                  context: t('students.kpi.photosHelp'),
                  value: `${record.photos.length}/3`,
                  icon: Icons.media
                }
              ]}
            />
          )}
          <Tabs defaultValue='overview' className='gap-4'>
            <div className='overflow-x-auto border-b pb-1'>
              <TabsList variant='line'>
                <TabsTrigger value='overview'>{t('menu.overview')}</TabsTrigger>
                <TabsTrigger value='photos'>{t('students.tabs.photos')}</TabsTrigger>
                <TabsTrigger value='exams'>{t('menu.exams')}</TabsTrigger>
                {officer && (
                  <TabsTrigger value='attendance'>{t('students.tabs.attendance')}</TabsTrigger>
                )}
                {officer && <TabsTrigger value='alerts'>{t('menu.alerts')}</TabsTrigger>}
                <TabsTrigger value='cases'>{t('menu.cases')}</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value='overview'>
              <OverviewPanel record={record} />
            </TabsContent>
            <TabsContent value='photos'>
              <div className='grid items-start gap-4 lg:grid-cols-2'>
                <Card>
                  <CardHeader>
                    <CardTitle>{t('students.consent')}</CardTitle>
                    <CardDescription>{t('students.consentHelp')}</CardDescription>
                  </CardHeader>
                  <CardContent className='flex flex-col gap-4'>
                    <div className='flex flex-col gap-2'>
                      <Label htmlFor='form-version'>{t('students.formVersion')}</Label>
                      <Input
                        id='form-version'
                        maxLength={20}
                        value={form}
                        onChange={(e) => setForm(e.target.value)}
                      />
                    </div>
                    <div className='flex gap-2'>
                      <Button disabled={!form.trim()} onClick={() => void consent('GRANTED')}>
                        {t('students.grant')}
                      </Button>
                      {record.consent_status === 'GRANTED' && (
                        <Button
                          variant='outline'
                          disabled={!form.trim()}
                          onClick={() =>
                            ask(t('students.confirmWithdraw', { name: record.full_name }), () =>
                              consent('WITHDRAWN')
                            )
                          }
                        >
                          {t('students.withdraw')}
                        </Button>
                      )}
                    </div>
                    {record.consents.length > 0 && (
                      <ul
                        aria-label={t('students.history')}
                        className='flex flex-col gap-1 text-sm'
                      >
                        {record.consents.map((entry) => (
                          <li key={entry.recorded_at} className='text-muted-foreground'>
                            {t(`students.status.${entry.status}`)} · {entry.form_version} ·{' '}
                            {entry.recorded_by} · {when(entry.recorded_at)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
                <PhotosCard student={record} />
              </div>
            </TabsContent>
            <TabsContent value='exams'>
              <Exams record={record} />
            </TabsContent>
            {officer && (
              <>
                <TabsContent value='attendance'>
                  {figures && <AttendancePanel figures={figures} />}
                </TabsContent>
                <TabsContent value='alerts'>
                  <AlertsPanel studentId={record.id} />
                </TabsContent>
              </>
            )}
            <TabsContent value='cases'>
              <CasesPanel studentId={record.id} />
            </TabsContent>
          </Tabs>
        </div>
      )}
      <EditStudent student={editing && record ? record : null} onClose={() => setEditing(false)} />
      <EraseStudent
        student={deleting && record ? record : null}
        onClose={() => setDeleting(false)}
        onErased={() => {
          setErased(true);
          router.push('/dashboard/students');
        }}
      />
      {dialog}
    </Page>
  );
}
