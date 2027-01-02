'use client';

import { useTranslation } from 'react-i18next';
import { DeleteSheet } from '@/components/delete-sheet';
import { FormSheet } from '@/components/form-sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { Student, StudentRecord } from '@/lib/api-types';
import { useApi, useRun } from '@/lib/queries';
import { StudentEditor } from './student-editor';

export function EditStudent({
  student,
  onClose
}: {
  student: Student | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  // The consent and the photos are on the full record.
  const record = useApi<StudentRecord>(`/students/${student?.id}`, student !== null).data;
  return (
    <FormSheet
      open={student !== null}
      onClose={onClose}
      title={t('common.editName', { name: student?.full_name })}
    >
      {student &&
        (record?.id === student.id ? (
          <StudentEditor key={record.id} record={record} onDone={onClose} />
        ) : (
          <Skeleton className='h-64 w-full' />
        ))}
    </FormSheet>
  );
}

/** FR-309. It cannot be undone, so the matricule has to be typed (UI-03). */
export function EraseStudent({
  student,
  onClose,
  onErased
}: {
  student: Student | null;
  onClose: () => void;
  onErased?: () => void;
}) {
  const { t } = useTranslation();
  const run = useRun();
  return (
    <DeleteSheet
      open={student !== null}
      onClose={onClose}
      title={t('common.deleteName', { name: student?.full_name })}
      message={t('students.confirmErase', { name: student?.full_name })}
      typed={student?.matricule}
      askReason
      onDelete={async (reason) => {
        // Leave the page before the lists reload, or it would ask for a record that is gone.
        const done = await run(async () => {
          await api(`/students/${student!.id}`, { method: 'DELETE', body: { reason } });
          onErased?.();
        }, t('students.erased'));
        return done;
      }}
    />
  );
}
