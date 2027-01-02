'use client';

import { PersonName } from '@/components/person-name';
import { filterClass, SearchInput } from '@/components/filters';
import { KpiRow } from '@/components/kpi';
import { StatusPills } from '@/components/status-pills';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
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
import type { ConsentStatus, Page as ApiPage, Student, StudentFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { DrillBar } from '@/components/drill-bar';
import { drillPath, useDrill } from '@/lib/drill';
import { RowButtons } from '@/components/row-buttons';
import { studentKpis } from './kpis';
import { StudentEditor } from './student-editor';
import { EditStudent, EraseStudent } from './student-sheets';

/** SCR-09. */
export function StudentsScreen() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [consent, setConsent] = useState<'' | ConsentStatus>('');
  const [programme, setProgramme] = useState('');
  const [sort, setSort] = useState('name');
  const cursor = useCursor();
  const [editing, setEditing] = useState<Student | null>(null);
  const [doomed, setDoomed] = useState<Student | null>(null);
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (query) params.set('q', query);
  if (consent) params.set('consent', consent);
  if (programme) params.set('programme', programme);
  params.set('sort', sort);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const drill = useDrill();
  // A list opened from a graph shows what the graph counted, and no other filter.
  const students = useApi<ApiPage<Student>>(
    drill.active ? drillPath('/students', drill.query, cursor) : `/students?${params}`
  );
  const figures = useApi<StudentFigures>(
    `/summary/students${programme && `?programme=${encodeURIComponent(programme)}`}`
  );
  const totals = figures.data;

  // Every change of what is listed starts again from the first page.
  const show = (set: () => void) => {
    set();
    cursor.reset();
  };
  const sortable = (key: 'name' | 'matricule', label: string) => {
    const Icon = sort === key ? Icons.chevronUp : Icons.chevronDown;
    return (
      <button
        type='button'
        className='flex items-center gap-1 font-medium'
        onClick={() => show(() => setSort(sort === key ? `-${key}` : key))}
      >
        {label}
        {sort.replace('-', '') === key ? (
          <Icon aria-hidden className='size-3.5' />
        ) : (
          <Icons.chevronsUpDown aria-hidden className='size-3.5 opacity-50' />
        )}
      </button>
    );
  };

  const columns: Columns<Student> = [
    {
      id: 'matricule',
      header: () => sortable('matricule', t('students.matricule')),
      cell: ({ row }) => row.original.matricule
    },
    {
      id: 'name',
      header: () => sortable('name', t('students.fullName')),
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
      icon={Icons.teams}
      title={t('students.heading')}
      description={
        totals ? t('students.inTotal', { count: totals.total }) : t('students.description')
      }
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
      {totals && (
        <div className='mb-4 flex flex-col gap-4'>
          <KpiRow items={studentKpis(totals, t)} />
          {!drill.active && (
            <StatusPills
              label={t('students.consent')}
              value={consent}
              onChange={(value) => show(() => setConsent(value))}
              options={[
                { value: '', label: t('common.all'), count: totals.total },
                { value: 'GRANTED', label: t('students.status.GRANTED'), count: totals.granted },
                { value: 'NONE', label: t('students.status.NONE'), count: totals.none },
                {
                  value: 'WITHDRAWN',
                  label: t('students.status.WITHDRAWN'),
                  count: totals.withdrawn
                }
              ]}
            />
          )}
        </div>
      )}
      {drill.active && (
        <div className='mb-4'>
          <DrillBar
            label={drill.label}
            onClear={() => {
              drill.clear();
              cursor.reset();
            }}
          />
        </div>
      )}
      <ListTable
        numbered
        columns={columns}
        rows={students.data?.items}
        loading={students.loading}
        error={students.error}
        onRetry={students.reload}
        cursor={cursor}
        nextCursor={students.data?.next_cursor}
        emptyText={t(query || consent || programme ? 'empty.search' : 'empty.students')}
        toolbar={
          !drill.active && (
            <>
              <SearchInput
                label={t('students.search')}
                value={query}
                onChange={(value) => show(() => setQuery(value))}
              />
              <NativeSelect
                aria-label={t('students.programmeColumn')}
                className={filterClass(Boolean(programme))}
                value={programme}
                onChange={(e) => show(() => setProgramme(e.target.value))}
              >
                <NativeSelectOption value=''>{t('students.anyProgramme')}</NativeSelectOption>
                {totals?.programmes.map((name) => (
                  <NativeSelectOption key={name} value={name}>
                    {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </>
          )
        }
      />
      <FormSheet open={adding} onClose={() => setAdding(false)} title={t('students.new')}>
        <StudentEditor onDone={() => setAdding(false)} />
      </FormSheet>
      <EditStudent student={editing} onClose={() => setEditing(null)} />
      <EraseStudent student={doomed} onClose={() => setDoomed(null)} />
    </Page>
  );
}
