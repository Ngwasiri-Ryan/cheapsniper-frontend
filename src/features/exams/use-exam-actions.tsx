'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DeleteSheet } from '@/components/delete-sheet';
import { FormSheet } from '@/components/form-sheet';
import type { Columns } from '@/components/list-table';
import { RowButtons } from '@/components/row-buttons';
import { useAuth } from '@/features/auth/auth-provider';
import { api } from '@/lib/api';
import type { ExamSummary } from '@/lib/api-types';
import { ifMatch, useRun } from '@/lib/queries';
import { DetailsForm } from './details-form';
import { isPlanning } from './format';

export const canPlan = (roles: string[]) => roles.includes('OFFICER') || roles.includes('ADMIN');

/** The edit and delete column of a list of exams, with the panels it opens. */
export function useExamActions() {
  const { t } = useTranslation();
  const allowed = canPlan(useAuth().roles);
  const run = useRun();
  const [editing, setEditing] = useState<ExamSummary | null>(null);
  const [doomed, setDoomed] = useState<ExamSummary | null>(null);
  const name = (exam: ExamSummary | null) =>
    exam ? `${exam.course_code} ${exam.course_name}` : '';

  const columns: Columns<ExamSummary> = allowed
    ? [
        {
          id: 'actions',
          header: '',
          cell: ({ row: { original: exam } }) => (
            <RowButtons
              name={name(exam)}
              edit={{
                onClick: () => setEditing(exam),
                blocked: isPlanning(exam.state) ? undefined : t('errors.exam_locked')
              }}
              remove={{
                onClick: () => setDoomed(exam),
                blocked:
                  isPlanning(exam.state) || exam.state === 'CANCELLED'
                    ? undefined
                    : t('errors.exam_has_records')
              }}
            />
          )
        }
      ]
    : [];

  const sheets = (
    <>
      <FormSheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={t('common.editName', { name: name(editing) })}
      >
        {editing && (
          <DetailsForm
            initial={editing}
            submitLabel={t('common.save')}
            onSubmit={async (values) => {
              const saved = await run(
                () =>
                  api(`/exams/${editing.id}`, {
                    method: 'PATCH',
                    body: values,
                    headers: ifMatch(editing.version)
                  }),
                t('exams.saved')
              );
              if (saved) setEditing(null);
            }}
          />
        )}
      </FormSheet>
      <DeleteSheet
        open={doomed !== null}
        onClose={() => setDoomed(null)}
        title={t('common.deleteName', { name: name(doomed) })}
        message={t('exams.confirmDelete', { name: name(doomed) })}
        onDelete={() => run(() => api(`/exams/${doomed!.id}`, { method: 'DELETE' }))}
      />
    </>
  );

  return { columns, sheets };
}
