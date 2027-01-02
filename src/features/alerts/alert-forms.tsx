'use client';

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import type { AlertDetail, AlertPage, Attendance } from '@/lib/api-types';
import { api } from '@/lib/api';
import { ifMatch, useApi, useCreate, useRun } from '@/lib/queries';
import { Choice, Words } from './choice';
import { clock, isOpen, useAlertTitle } from './shared';

export type FormName = 'dismiss' | 'escalate' | 'student' | 'note' | 'second';

const REASONS = ['FALSE_DETECTION', 'ALLOWED', 'RESOLVED', 'OTHER'] as const;

function Buttons({
  submit,
  disabled,
  onCancel
}: {
  submit: string;
  disabled?: boolean;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className='flex justify-end gap-2'>
      <Button type='button' variant='ghost' onClick={onCancel}>
        {t('common.cancel')}
      </Button>
      <Button type='submit' disabled={disabled}>
        {submit}
      </Button>
    </div>
  );
}

type Props = { alert: AlertDetail; done: () => void };

function DismissForm({ alert, done }: Props) {
  const { t } = useTranslation();
  const run = useRun();
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [note, setNote] = useState('');
  const serious = alert.severity === 'HIGH';
  async function send(event: FormEvent) {
    event.preventDefault();
    const ok = await run(
      () =>
        api(`/alerts/${alert.id}/dismiss`, {
          method: 'POST',
          body: { reason, note: note.trim() || null },
          headers: ifMatch(alert.version)
        }),
      t('alerts.dismissed')
    );
    if (ok) done();
  }
  return (
    <form onSubmit={send}>
      <FieldGroup>
        <Choice
          id='dismiss-reason'
          label={t('common.reason')}
          value={reason}
          onChange={setReason}
          options={REASONS.map((key) => [key, t(`alerts.reasons.${key}`)])}
        />
        <Words
          id='dismiss-note'
          label={t(serious ? 'alerts.noteRequired' : 'alerts.noteOptional')}
          value={note}
          onChange={setNote}
          maxLength={1000}
          required={serious}
        />
        {serious && <p className='text-muted-foreground text-sm'>{t('alerts.secondNeeded')}</p>}
        <Buttons submit={t('alerts.dismiss')} disabled={serious && !note.trim()} onCancel={done} />
      </FieldGroup>
    </form>
  );
}

function EscalateForm({ alert, done }: Props) {
  const { t } = useTranslation();
  const run = useRun();
  const title = useAlertTitle();
  const [summary, setSummary] = useState('');
  const [also, setAlso] = useState<string[]>([]);
  // Other open alerts of the room about the same student, or about nobody in particular.
  const others = useApi<AlertPage>(
    `/alerts?exam_room_id=${alert.exam_room_id}&status=NEW&status=ACKNOWLEDGED&limit=50`
  );
  const related = (others.data?.items ?? []).filter(
    (other) =>
      other.id !== alert.id &&
      isOpen(other) &&
      (!other.student || !alert.student || other.student.id === alert.student.id)
  );
  async function send(event: FormEvent) {
    event.preventDefault();
    const path = `/alerts/${alert.id}/escalate`;
    const ok = await run(
      () =>
        api(path, {
          method: 'POST',
          body: { summary: summary.trim(), also_alert_ids: also },
          headers: { ...ifMatch(alert.version), 'Idempotency-Key': crypto.randomUUID() }
        }),
      t('alerts.escalated')
    );
    if (ok) done();
  }
  return (
    <form onSubmit={send}>
      <FieldGroup>
        <Words
          id='escalate-summary'
          label={t('alerts.summary')}
          value={summary}
          onChange={setSummary}
          maxLength={2000}
          required
        />
        {related.length > 0 && (
          <fieldset className='flex max-h-40 flex-col gap-2 overflow-y-auto text-sm'>
            <legend className='mb-2 font-medium'>{t('alerts.addToCase')}</legend>
            {related.map((other) => (
              <label key={other.id} className='flex items-center gap-2'>
                <input
                  type='checkbox'
                  checked={also.includes(other.id)}
                  onChange={(e) =>
                    setAlso(
                      e.target.checked ? [...also, other.id] : also.filter((id) => id !== other.id)
                    )
                  }
                />
                {title(other)} · {clock(other.last_event_at)}
                {other.student ? ` · ${other.student.full_name}` : ''}
              </label>
            ))}
          </fieldset>
        )}
        <Buttons submit={t('alerts.escalate')} disabled={!summary.trim()} onCancel={done} />
      </FieldGroup>
    </form>
  );
}

function StudentForm({ alert, done }: Props) {
  const { t } = useTranslation();
  const run = useRun();
  const room = useApi<Attendance>(`/exam-rooms/${alert.exam_room_id}/attendance`);
  const [student, setStudent] = useState(alert.student?.id ?? '');
  async function send(event: FormEvent) {
    event.preventDefault();
    const ok = await run(
      () =>
        api(`/alerts/${alert.id}/student`, {
          method: 'PATCH',
          body: { student_id: student },
          headers: ifMatch(alert.version)
        }),
      t('alerts.studentSaved')
    );
    if (ok) done();
  }
  return (
    <form onSubmit={send}>
      <FieldGroup>
        <Choice
          id='alert-student'
          label={t('alerts.student')}
          value={student}
          onChange={setStudent}
          options={[
            ['', t('alerts.chooseStudent')],
            ...(room.data?.items ?? []).map(
              (row) => [row.student_id, `${row.full_name} (${row.matricule})`] as [string, string]
            )
          ]}
        />
        <Buttons submit={t('common.save')} disabled={!student} onCancel={done} />
      </FieldGroup>
    </form>
  );
}

function NoteForm({ alert, done }: Props) {
  const { t } = useTranslation();
  const run = useRun();
  const create = useCreate();
  const [note, setNote] = useState('');
  async function send(event: FormEvent) {
    event.preventDefault();
    const ok = await run(
      () => create(`/alerts/${alert.id}/notes`, { note: note.trim() }),
      t('alerts.noteSaved')
    );
    if (ok) done();
  }
  return (
    <form onSubmit={send}>
      <FieldGroup>
        <Words
          id='alert-note'
          label={t('alerts.note')}
          value={note}
          onChange={setNote}
          maxLength={1000}
          required
        />
        <Buttons submit={t('common.save')} disabled={!note.trim()} onCancel={done} />
      </FieldGroup>
    </form>
  );
}

function SecondLookForm({ alert, done }: Props) {
  const { t } = useTranslation();
  const run = useRun();
  const [result, setResult] = useState('AGREE');
  const [note, setNote] = useState('');
  async function send(event: FormEvent) {
    event.preventDefault();
    const ok = await run(
      () =>
        api(`/alerts/${alert.id}/second-look`, {
          method: 'POST',
          body: { result, note: note.trim() || null },
          headers: ifMatch(alert.version)
        }),
      t('alerts.secondDone')
    );
    if (ok) done();
  }
  return (
    <form onSubmit={send}>
      <FieldGroup>
        <Choice
          id='second-result'
          label={t('alerts.secondLook')}
          value={result}
          onChange={setResult}
          options={[
            ['AGREE', t('alerts.agree')],
            ['REOPEN', t('alerts.reopen')]
          ]}
        />
        <Words
          id='second-note'
          label={t('alerts.noteOptional')}
          value={note}
          onChange={setNote}
          maxLength={1000}
        />
        <Buttons submit={t('common.save')} onCancel={done} />
      </FieldGroup>
    </form>
  );
}

export const FORMS = {
  dismiss: DismissForm,
  escalate: EscalateForm,
  student: StudentForm,
  note: NoteForm,
  second: SecondLookForm
};
