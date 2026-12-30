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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { EnrolmentSheets, type Seat } from '@/features/exams/enrolment-sheets';
import { isPlanning, STATE_TONE } from '@/features/exams/format';
import type { StudentExam, StudentRecord } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi, useCreate, useRun } from '@/lib/queries';
import { PhotosCard } from './photos-card';
import { EditStudent, EraseStudent } from './student-sheets';
import { CONSENT_TONE } from './tones';

function Details({ record }: { record: StudentRecord }) {
  const { t } = useTranslation();
  const accepted = record.photos.filter((p) => p.status === 'ACCEPTED').length;
  const facts: [string, React.ReactNode][] = [
    [t('students.matricule'), record.matricule],
    [t('students.fullName'), record.full_name],
    [t('students.programmeColumn'), record.programme ?? '—'],
    [
      t('students.consent'),
      <StatusDot key='consent' tone={CONSENT_TONE[record.consent_status]}>
        {t(`students.status.${record.consent_status}`)}
      </StatusDot>
    ],
    [t('students.photosAdded'), `${record.photos.length}/3`],
    [t('students.ready'), t(accepted === 3 ? 'students.readyYes' : 'students.readyNo')]
  ];
  return (
    <Card role='group' aria-label={t('students.details')}>
      <CardHeader>
        <CardTitle>{t('students.details')}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className='divide-border/60 flex flex-col divide-y text-sm'>
          {facts.map(([name, value]) => (
            <div key={name} className='flex justify-between gap-3 py-2'>
              <dt className='text-muted-foreground'>{name}</dt>
              <dd className='text-right'>{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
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
    <section className='flex flex-col gap-3 lg:col-span-2'>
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

/** SCR-10: everything held about one student. History of alerts follows with detection. */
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

  const consent = (status: 'GRANTED' | 'WITHDRAWN') =>
    run(() => create(`/students/${studentId}/consents`, { status, form_version: form }));

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      title={record?.full_name ?? t('students.record')}
      description={record?.matricule}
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
        <div className='grid items-start gap-4 lg:grid-cols-2'>
          <Details record={record} />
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
                <ul aria-label={t('students.history')} className='flex flex-col gap-1 text-sm'>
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
          <Exams record={record} />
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
