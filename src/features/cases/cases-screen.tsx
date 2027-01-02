'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { ListTable, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { StatusDot } from '@/components/status-dot';
import { StatusPills } from '@/components/status-pills';
import { Picture } from '@/features/alerts/shared';
import type { CaseFigures, Incident } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { DrillBar } from '@/components/drill-bar';
import { drillPath, useDrill } from '@/lib/drill';
import { caseKpis } from './kpis';
import { CASE_STATES, CASE_TONE } from './shared';

/** SCR-16. A reviewer gets their own cases; the server decides (API-100). */
export function CasesScreen({ appeals }: { appeals?: boolean }) {
  const { t } = useTranslation();
  const [chosen, setStatus] = useState('');
  const status = appeals ? 'APPEALED' : chosen;
  const figures = useApi<CaseFigures>('/summary/cases', true, 30000).data;
  const drill = useDrill();
  const cases = useApi<{ items: Incident[]; total: number }>(
    drill.active
      ? drillPath('/incidents', drill.query, { size: 200 })
      : `/incidents?limit=200${status && `&status=${status}`}`,
    true,
    10000
  );

  const columns: Columns<Incident> = [
    {
      id: 'reference',
      header: t('cases.reference'),
      cell: ({ row: { original: one } }) => (
        <Link
          href={`/dashboard/cases/${one.id}`}
          className='flex items-center gap-3 font-medium hover:underline'
        >
          <Picture id={one.picture_id} alt='' className='h-10 w-16 shrink-0 rounded' />
          {one.reference}
        </Link>
      )
    },
    {
      id: 'exam',
      header: t('cases.exam'),
      cell: ({ row }) => `${row.original.course_code} · ${row.original.room}`
    },
    {
      id: 'student',
      header: t('alerts.student'),
      cell: ({ row }) => row.original.student?.full_name ?? '—'
    },
    {
      id: 'status',
      header: t('cases.status'),
      cell: ({ row }) => (
        <StatusDot tone={CASE_TONE[row.original.status]}>
          {t(`cases.states.${row.original.status}`)}
          {row.original.legal_hold ? ` · ${t('cases.held')}` : ''}
        </StatusDot>
      )
    },
    {
      id: 'outcome',
      header: t('cases.outcome'),
      cell: ({ row }) => (row.original.outcome ? t(`cases.outcomes.${row.original.outcome}`) : '—')
    },
    {
      id: 'reviewer',
      header: t('cases.reviewer'),
      cell: ({ row }) => row.original.reviewer?.full_name ?? '—'
    },
    { id: 'opened', header: t('cases.opened'), cell: ({ row }) => when(row.original.opened_at) }
  ];

  return (
    <Page
      roles={['ADMIN', 'OFFICER', 'REVIEWER']}
      icon={Icons.post}
      title={t(appeals ? 'cases.appeals' : 'cases.heading')}
      description={t(appeals ? 'cases.appealsHelp' : 'cases.help')}
    >
      <div className='mb-4 flex flex-col gap-4'>
        <KpiRow items={caseKpis(figures, t)} />
        {!appeals && !drill.active && (
          <StatusPills<string>
            label={t('cases.status')}
            value={chosen}
            onChange={setStatus}
            options={[
              { value: '', label: t('common.all'), count: figures?.total },
              ...CASE_STATES.map((key) => ({
                value: key,
                label: t(`cases.states.${key}`),
                count: figures?.[key.toLowerCase() as Lowercase<typeof key>]
              }))
            ]}
          />
        )}
      </div>
      {drill.active && (
        <div className='mb-4'>
          <DrillBar label={drill.label} onClear={drill.clear} />
        </div>
      )}
      <ListTable
        numbered
        columns={columns}
        rows={cases.data?.items}
        loading={cases.loading}
        error={cases.error}
        onRetry={cases.reload}
        emptyText={t(appeals ? 'cases.noAppeals' : 'cases.none')}
      />
    </Page>
  );
}
