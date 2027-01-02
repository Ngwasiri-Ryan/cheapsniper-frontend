'use client';

import { StatusDot } from '@/components/status-dot';
import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { StatusPills } from '@/components/status-pills';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { Button, buttonVariants } from '@/components/ui/button';
import { filterClass, SearchInput } from '@/components/filters';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/auth-provider';
import {
  EXAM_STATES,
  type ExamFigures,
  type ExamSummary,
  type Page as ApiPage
} from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { DrillBar } from '@/components/drill-bar';
import { drillPath, useDrill } from '@/lib/drill';
import { STATE_TONE } from './format';
import { examKpis } from './kpis';
import { useExamActions } from './use-exam-actions';

const NO_FILTER = { q: '', state: '', from: '', to: '' };

/** SCR-06. */
export function ExamsScreen() {
  const { t } = useTranslation();
  const officer = useAuth().roles.includes('OFFICER');
  // The state is in the address too, so that other screens can link to one state.
  const [stateParam] = useQueryState('state', parseAsStringLiteral(EXAM_STATES));
  const [filter, setFilter] = useState({ ...NO_FILTER, state: stateParam ?? '' });
  const filtered = Object.values(filter).some(Boolean);
  const cursor = useCursor();
  const drill = useDrill();
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (filter.q) params.set('q', filter.q);
  if (filter.state) params.set('state', filter.state);
  if (filter.from) params.set('from', new Date(`${filter.from}T00:00`).toISOString());
  if (filter.to) params.set('to', new Date(`${filter.to}T23:59`).toISOString());
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  // A list opened from a graph shows what the graph counted, and no other filter.
  const exams = useApi<ApiPage<ExamSummary>>(
    drill.active ? drillPath('/exams', drill.query, cursor) : `/exams?${params}`
  );

  const figures = useApi<ExamFigures>('/summary/exams', true, 30000).data;

  const change = (key: keyof typeof filter, value: string) => {
    setFilter({ ...filter, [key]: value });
    cursor.reset();
  };

  const actions = useExamActions();
  const columns: Columns<ExamSummary> = [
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
    { id: 'rooms', header: t('exams.rooms'), cell: ({ row }) => row.original.room_count },
    { id: 'students', header: t('exams.students'), cell: ({ row }) => row.original.student_count },
    {
      id: 'state',
      header: t('exams.state'),
      cell: ({ row }) => (
        <StatusDot tone={STATE_TONE[row.original.state]}>
          {t(`exams.states.${row.original.state}`)}
        </StatusDot>
      )
    },
    ...actions.columns
  ];

  return (
    <Page
      roles={['ADMIN', 'OFFICER', 'INVIGILATOR']}
      icon={Icons.forms}
      title={t('exams.heading')}
      description={t('exams.description')}
      action={
        officer && (
          <Link href='/dashboard/exams/new' className={buttonVariants()}>
            <Icons.add /> {t('exams.new')}
          </Link>
        )
      }
    >
      <div className='mb-4 flex flex-col gap-4'>
        <KpiRow items={examKpis(figures, t)} />
        {!drill.active && (
          <StatusPills<string>
            label={t('exams.state')}
            value={filter.state}
            onChange={(value) => change('state', value)}
            options={[
              { value: '', label: t('common.all'), count: figures?.total },
              ...EXAM_STATES.map((state) => ({
                value: state,
                label: t(`exams.states.${state}`),
                count: figures?.[state.toLowerCase() as Lowercase<typeof state>]
              }))
            ]}
          />
        )}
      </div>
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
        rows={exams.data?.items}
        loading={exams.loading}
        error={exams.error}
        onRetry={exams.reload}
        cursor={cursor}
        nextCursor={exams.data?.next_cursor}
        emptyText={t(filtered ? 'empty.search' : 'empty.exams')}
        toolbar={
          !drill.active && (
            <>
              <SearchInput
                label={t('exams.search')}
                value={filter.q}
                onChange={(value) => change('q', value)}
              />
              {(['from', 'to'] as const).map((key) => (
                <label
                  key={key}
                  className='text-muted-foreground flex items-center gap-2 text-[0.8125rem] font-medium'
                >
                  {t(`exams.${key}`)}
                  <Input
                    type='date'
                    className={cn('w-40', filterClass(Boolean(filter[key])))}
                    value={filter[key]}
                    onChange={(e) => change(key, e.target.value)}
                  />
                </label>
              ))}
              {filtered && (
                <Button
                  variant='ghost'
                  size='sm'
                  onClick={() => {
                    setFilter(NO_FILTER);
                    cursor.reset();
                  }}
                >
                  {t('common.clear')}
                </Button>
              )}
            </>
          )
        }
      />
      {actions.sheets}
    </Page>
  );
}
