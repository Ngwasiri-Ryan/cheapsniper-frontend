'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DeleteSheet } from '@/components/delete-sheet';
import { FormSheet } from '@/components/form-sheet';
import { LoadError } from '@/components/load-error';
import { Field, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { Enrolment, Exam, Page } from '@/lib/api-types';
import { ifMatch, useApi, useRun } from '@/lib/queries';
import { AccommodationForm } from './accommodation-form';
import { isPlanning, roomName } from './format';

export type Seat = { examId: string; studentId: string; name: string };

const everyone = (examId: string) => api<Page<Enrolment>>(`/exams/${examId}/enrolments?limit=2000`);

/** The API takes an exam's whole list of students, so a change to one sends them all. */
async function save(examId: string, change: (list: Enrolment[]) => Enrolment[]) {
  const [exam, list] = await Promise.all([api<Exam>(`/exams/${examId}`), everyone(examId)]);
  await api(`/exams/${examId}/enrolments`, {
    method: 'PUT',
    body: {
      items: change(list.items).map(({ student_id, exam_room_id, seat_id }) => ({
        student_id,
        exam_room_id,
        seat_id
      }))
    },
    headers: ifMatch(exam.version)
  });
}

function EditForm({ seat, onClose }: { seat: Seat; onClose: () => void }) {
  const { t } = useTranslation();
  const run = useRun();
  const exam = useApi<Exam>(`/exams/${seat.examId}`);
  const list = useApi<Page<Enrolment>>(`/exams/${seat.examId}/enrolments?limit=2000`);
  const student = list.data?.items.find((s) => s.student_id === seat.studentId);
  const [room, setRoom] = useState('');

  if (exam.error) return <LoadError error={exam.error} onRetry={exam.reload} />;
  if (list.error) return <LoadError error={list.error} onRetry={list.reload} />;
  if (!exam.data || !student) return <Skeleton className='h-64 w-full' />;
  const chosen = room || student.exam_room_id;

  return (
    <AccommodationForm
      student={student}
      types={exam.data.rules.map((rule) => rule.event_type)}
      onSubmit={async (values) => {
        const saved = await run(async () => {
          if (chosen !== student.exam_room_id) {
            await save(seat.examId, (all) =>
              all.map((s) =>
                s.student_id === seat.studentId ? { ...s, exam_room_id: chosen, seat_id: null } : s
              )
            );
          }
          const now = (await everyone(seat.examId)).items.find(
            (s) => s.student_id === seat.studentId
          )!;
          await api(`/exams/${seat.examId}/enrolments/${seat.studentId}/accommodation`, {
            method: 'PUT',
            body: values,
            headers: ifMatch(now.version)
          });
        }, t('accommodation.saved'));
        if (saved) onClose();
      }}
    >
      <Field>
        <FieldLabel htmlFor='enrolment-room'>{t('wizard.intoRoom')}</FieldLabel>
        <NativeSelect
          id='enrolment-room'
          value={chosen}
          disabled={!isPlanning(exam.data.state)}
          onChange={(e) => setRoom(e.target.value)}
        >
          {exam.data.rooms.map((r) => (
            <NativeSelectOption key={r.id} value={r.id}>
              {roomName(r)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
    </AccommodationForm>
  );
}

/** Editing and removing one student's place in one exam. */
export function EnrolmentSheets({
  editing,
  removing,
  onClose
}: {
  editing: Seat | null;
  removing: Seat | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const run = useRun();
  return (
    <>
      <FormSheet
        open={editing !== null}
        onClose={onClose}
        title={t('accommodation.title', { name: editing?.name })}
      >
        {editing && <EditForm seat={editing} onClose={onClose} />}
      </FormSheet>
      <DeleteSheet
        open={removing !== null}
        onClose={onClose}
        title={t('wizard.remove', { name: removing?.name })}
        message={t('wizard.confirmRemove', { name: removing?.name })}
        onDelete={() =>
          run(() =>
            save(removing!.examId, (all) => all.filter((s) => s.student_id !== removing!.studentId))
          )
        }
      />
    </>
  );
}
