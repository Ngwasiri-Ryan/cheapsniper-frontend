'use client';

import { PersonName } from '@/components/person-name';
import { SearchInput } from '@/components/filters';
import { StatusDot } from '@/components/status-dot';
import { CONSENT_TONE } from './tones';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FormSheet } from '@/components/form-sheet';
import { Icons } from '@/components/icons';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { Button, buttonVariants } from '@/components/ui/button';
import type { Page as ApiPage, Student } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { RowButtons } from '@/components/row-buttons';
import { StudentCreate } from './student-create';
import { EditStudent, EraseStudent } from './student-sheets';

/** SCR-09. */
export function StudentsScreen() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const cursor = useCursor();
  const [editing, setEditing] = useState<Student | null>(null);
  const [doomed, setDoomed] = useState<Student | null>(null);
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (query) params.set('q', query);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const students = useApi<ApiPage<Student>>(`/students?${params}`);

  const columns: Columns<Student> = [
    { id: 'matricule', header: t('students.matricule'), cell: ({ row }) => row.original.matricule },
    {
      id: 'name',
      header: t('students.fullName'),
      cell: ({ row }) => (
        <PersonName name={row.original.full_name}>
          <Link
            href={`/dashboard/students/${row.original.id}`}
            className='font-medium hover:underline'
          >
            {row.original.full_name}
          </Link>
        </PersonName>
      )
    },
    {
      id: 'programme',
      header: t('students.programmeColumn'),
      cell: ({ row }) => row.original.programme
    },
    {
      id: 'photos',
      header: t('photos.heading'),
      cell: ({ row }) => `${row.original.photo_count}/3`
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
      id: 'actions',
      header: '',
      cell: ({ row: { original: s } }) => (
        <RowButtons
          name={s.full_name}
          edit={{ onClick: () => setEditing(s) }}
          remove={{ onClick: () => setDoomed(s) }}
        />
      )
    }
  ];

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      title={t('students.heading')}
      description={t('students.description')}
      action={
        <div className='flex gap-2'>
          <Link
            href='/dashboard/students/import'
            className={buttonVariants({ variant: 'outline' })}
          >
            {t('imports.heading')}
          </Link>
          <Button onClick={() => setAdding(true)}>
            <Icons.add /> {t('students.new')}
          </Button>
        </div>
      }
    >
      <ListTable
        columns={columns}
        rows={students.data?.items}
        loading={students.loading}
        error={students.error}
        onRetry={students.reload}
        cursor={cursor}
        nextCursor={students.data?.next_cursor}
        emptyText={t(query ? 'empty.search' : 'empty.students')}
        toolbar={
          <SearchInput
            label={t('students.search')}
            value={query}
            onChange={(value) => {
              setQuery(value);
              cursor.reset();
            }}
          />
        }
      />
      <FormSheet open={adding} onClose={() => setAdding(false)} title={t('students.new')}>
        <StudentCreate onDone={() => setAdding(false)} />
      </FormSheet>
      <EditStudent student={editing} onClose={() => setEditing(null)} />
      <EraseStudent student={doomed} onClose={() => setDoomed(null)} />
    </Page>
  );
}
