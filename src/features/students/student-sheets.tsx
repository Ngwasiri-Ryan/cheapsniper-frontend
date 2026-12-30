'use client';

import { useTranslation } from 'react-i18next';
import { DeleteSheet } from '@/components/delete-sheet';
import { FormSheet } from '@/components/form-sheet';
import { api } from '@/lib/api';
import type { Student } from '@/lib/api-types';
import { ifMatch, useRun } from '@/lib/queries';
import { StudentForm } from './student-form';

export function EditStudent({
  student,
  onClose
}: {
  student: Student | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const run = useRun();
  return (
    <FormSheet
      open={student !== null}
      onClose={onClose}
      title={t('common.editName', { name: student?.full_name })}
    >
      {student && (
        <StudentForm
          initial={student}
          submitLabel={t('common.save')}
          onSubmit={async (values) => {
            const saved = await run(
              () =>
                api(`/students/${student.id}`, {
                  method: 'PATCH',
                  body: values,
                  headers: ifMatch(student.version)
                }),
              t('students.saved')
            );
            if (saved) onClose();
          }}
        />
      )}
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
