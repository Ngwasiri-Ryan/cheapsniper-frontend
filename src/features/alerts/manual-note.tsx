'use client';

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { FieldGroup } from '@/components/ui/field';
import type { Attendance } from '@/lib/api-types';
import { useApi, useCreate, useRun } from '@/lib/queries';
import { Choice, Words } from './choice';

function NoteForm({ examRoomId, done }: { examRoomId: string; done: () => void }) {
  const { t } = useTranslation();
  const run = useRun();
  const create = useCreate();
  const room = useApi<Attendance>(`/exam-rooms/${examRoomId}/attendance`);
  const [student, setStudent] = useState('');
  const [kind, setKind] = useState('PHONE');
  const [severity, setSeverity] = useState('MEDIUM');
  const [note, setNote] = useState('');
  async function send(event: FormEvent) {
    event.preventDefault();
    const ok = await run(
      () =>
        create(`/exam-rooms/${examRoomId}/manual-events`, {
          student_id: student || null,
          observed_type: kind,
          severity,
          note: note.trim()
        }),
      t('alerts.manualSaved')
    );
    if (ok) done();
  }
  return (
    <form onSubmit={send}>
      <FieldGroup>
        <Choice
          id='manual-student'
          label={t('alerts.student')}
          value={student}
          onChange={setStudent}
          options={[
            ['', t('alerts.nobody')],
            ...(room.data?.items ?? []).map(
              (row) => [row.student_id, `${row.full_name} (${row.matricule})`] as [string, string]
            )
          ]}
        />
        <Choice
          id='manual-kind'
          label={t('alerts.category')}
          value={kind}
          onChange={setKind}
          options={['PHONE', 'IDENTITY', 'OTHER'].map((key) => [key, t(`alerts.noted.${key}`)])}
        />
        <Choice
          id='manual-severity'
          label={t('alerts.severityLabel')}
          value={severity}
          onChange={setSeverity}
          options={['LOW', 'MEDIUM', 'HIGH'].map((key) => [key, t(`alerts.severity.${key}`)])}
        />
        <Words
          id='manual-text'
          label={t('alerts.whatYouSaw')}
          value={note}
          onChange={setNote}
          maxLength={1000}
          required
        />
        <div className='flex justify-end gap-2'>
          <Button type='button' variant='ghost' onClick={done}>
            {t('common.cancel')}
          </Button>
          <Button type='submit' disabled={!note.trim()}>
            {t('common.save')}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}

/** UC-09: what a person saw for themselves. */
export function ManualNote({ examRoomId }: { examRoomId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size='sm' variant='outline' onClick={() => setOpen(true)}>
        {t('alerts.manual')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('alerts.manual')}</DialogTitle>
            <DialogDescription>{t('alerts.manualHelp')}</DialogDescription>
          </DialogHeader>
          {open && <NoteForm examRoomId={examRoomId} done={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
