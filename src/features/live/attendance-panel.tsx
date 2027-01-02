'use client';

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FormSheet } from '@/components/form-sheet';
import { ListTable, type Columns } from '@/components/list-table';
import { PersonName } from '@/components/person-name';
import { RowButtons } from '@/components/row-buttons';
import { StatusDot } from '@/components/status-dot';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { api } from '@/lib/api';
import type { Attendance, AttendanceRow } from '@/lib/api-types';
import { ifMatch, useApi, useCreate, useRun } from '@/lib/queries';

const TONE = { PRESENT: 'good', ABSENT: 'off', LEFT_EARLY: 'wait' } as const;
const STATUSES = ['PRESENT', 'ABSENT', 'LEFT_EARLY'] as const;

function ChangeForm({
  row,
  onSave
}: {
  row: AttendanceRow;
  onSave: (status: string, reason: string) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const [status, setStatus] = useState(row.status === 'PRESENT' ? 'ABSENT' : 'PRESENT');
  const [reason, setReason] = useState('');
  function send(event: FormEvent) {
    event.preventDefault();
    void onSave(status, reason.trim());
  }
  return (
    <form onSubmit={send}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor='attendance-status'>{t('attendance.status')}</FieldLabel>
          <NativeSelect
            id='attendance-status'
            value={status}
            onChange={(e) => setStatus(e.target.value as AttendanceRow['status'])}
          >
            {STATUSES.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {t(`attendance.states.${value}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor='attendance-reason'>{t('common.reason')}</FieldLabel>
          <Input
            id='attendance-reason'
            required
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <Button type='submit' disabled={!reason.trim()}>
          {t('common.save')}
        </Button>
      </FieldGroup>
    </form>
  );
}

function LeaveForm({ onSave }: { onSave: (reason: string) => Promise<unknown> }) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void onSave(reason.trim());
      }}
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor='leave-reason'>{t('common.reason')}</FieldLabel>
          <Input
            id='leave-reason'
            required
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <Button type='submit' disabled={!reason.trim()}>
          {t('common.save')}
        </Button>
      </FieldGroup>
    </form>
  );
}

/** Who is in the room: marked by face where everyone agreed to it, and by staff (FR-601 to 603). */
export function AttendancePanel({ examRoomId, running }: { examRoomId: string; running: boolean }) {
  const { t } = useTranslation();
  const run = useRun();
  const path = `/exam-rooms/${examRoomId}/attendance`;
  const attendance = useApi<Attendance>(path, true, 5000);
  const [editing, setEditing] = useState<AttendanceRow | null>(null);
  const [leaving, setLeaving] = useState<AttendanceRow | null>(null);
  const create = useCreate();
  const data = attendance.data;
  const back = (row: AttendanceRow) =>
    run(
      () =>
        api(`/breaks/${row.break_id}`, {
          method: 'PATCH',
          body: {},
          headers: ifMatch(row.break_version!)
        }),
      t('attendance.returned')
    );

  const columns: Columns<AttendanceRow> = [
    { id: 'matricule', header: t('students.matricule'), cell: ({ row }) => row.original.matricule },
    {
      id: 'name',
      header: t('students.fullName'),
      cell: ({ row }) => <PersonName name={row.original.full_name} />
    },
    {
      id: 'status',
      header: t('attendance.status'),
      cell: ({ row }) => (
        <StatusDot tone={TONE[row.original.status]}>
          {t(`attendance.states.${row.original.status}`)}
          {row.original.arrived_late ? ` · ${t('attendance.late')}` : ''}
        </StatusDot>
      )
    },
    {
      id: 'how',
      header: t('attendance.how'),
      cell: ({ row }) =>
        row.original.method ? t(`attendance.methods.${row.original.method}`) : '—'
    },
    {
      id: 'seen',
      header: t('attendance.firstSeen'),
      cell: ({ row }) =>
        row.original.first_seen_at ? new Date(row.original.first_seen_at).toLocaleTimeString() : '—'
    },
    {
      id: 'out',
      header: t('attendance.break'),
      cell: ({ row: { original: row } }) => (
        <div className='flex items-center gap-2'>
          <span className='tabular-nums'>
            {row.out_since
              ? t('attendance.outSince', { time: new Date(row.out_since).toLocaleTimeString() })
              : row.minutes_out
                ? t('attendance.minutesOut', { count: row.minutes_out })
                : '—'}
          </span>
          {running && row.out_since && (
            <Button
              size='sm'
              variant='outline'
              aria-label={`${t('attendance.back')}: ${row.full_name}`}
              onClick={() => void back(row)}
            >
              {t('attendance.back')}
            </Button>
          )}
          {running && !row.out_since && row.status === 'PRESENT' && (
            <Button
              size='sm'
              variant='ghost'
              aria-label={`${t('attendance.leave')}: ${row.full_name}`}
              onClick={() => setLeaving(row)}
            >
              {t('attendance.leave')}
            </Button>
          )}
        </div>
      )
    },
    {
      id: 'actions',
      header: t('rooms.actions'),
      cell: ({ row }) => (
        <RowButtons
          name={row.original.full_name}
          edit={{ onClick: () => setEditing(row.original) }}
        />
      )
    }
  ];

  return (
    <Card role='region' aria-label={t('attendance.heading')}>
      <CardHeader>
        <CardTitle>
          {t('attendance.heading')}
          {data ? ` · ${t('attendance.counts', data)}` : ''}
        </CardTitle>
        {data && data.face_check !== 'ON' && (
          <CardDescription>
            {t(`attendance.check.${data.face_check}`, { count: data.students_not_checked })}
          </CardDescription>
        )}
        {data && data.face_check === 'ON' && data.students_not_checked > 0 && (
          <CardDescription>
            {t('attendance.noTemplate', { count: data.students_not_checked })}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <ListTable
          columns={columns}
          rows={data?.items}
          loading={attendance.loading}
          error={attendance.error}
          onRetry={attendance.reload}
          pageSize={50}
          fit
        />
      </CardContent>
      <FormSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? t('attendance.change', { name: editing.full_name }) : ''}
      >
        {editing && (
          <ChangeForm
            row={editing}
            onSave={async (status, reason) => {
              const saved = await run(
                () =>
                  api(`${path}/${editing.student_id}`, {
                    method: 'PATCH',
                    body: { status, reason },
                    headers: ifMatch(editing.version)
                  }),
                t('attendance.saved')
              );
              if (saved) setEditing(null);
            }}
          />
        )}
      </FormSheet>
      <Dialog open={leaving !== null} onOpenChange={(next) => !next && setLeaving(null)}>
        <DialogContent>
          {leaving && (
            <>
              <DialogHeader>
                <DialogTitle>{t('attendance.leaveTitle', { name: leaving.full_name })}</DialogTitle>
              </DialogHeader>
              <LeaveForm
                onSave={async (reason) => {
                  const saved = await run(
                    () =>
                      create(`/exam-rooms/${examRoomId}/breaks`, {
                        student_id: leaving.student_id,
                        reason
                      }),
                    t('attendance.left')
                  );
                  if (saved) setLeaving(null);
                }}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
