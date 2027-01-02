'use client';

import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { filterClass } from '@/components/filters';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { StatusDot } from '@/components/status-dot';
import { StatusPills } from '@/components/status-pills';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAuth } from '@/features/auth/auth-provider';
import type { Alert, AlertFigures, AlertPage } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { DrillBar } from '@/components/drill-bar';
import { drillPath, useDrill } from '@/lib/drill';
import { AlertView, type Opened } from './alert-dialog';
import { alertKpis } from './kpis';
import { Picture, SEVERITY_TONE, STATUS_TONE, useAlertTitle } from './shared';

const VIEWS = {
  open: 'status=NEW&status=ACKNOWLEDGED&sort=severity',
  second: 'needs_second_look=true&sort=severity',
  all: 'status=DISMISSED&status=ESCALATED',
  DISMISSED: 'status=DISMISSED',
  ESCALATED: 'status=ESCALATED'
} as const;
type View = keyof typeof VIEWS;

/** The queue, or the history, across every room a person is in charge of (API-80). */
export function AlertsScreen({ history }: { history?: boolean }) {
  const { t } = useTranslation();
  const title = useAlertTitle();
  // The second look is an officer's work.
  const officer = useAuth().roles.includes('OFFICER');
  // The bell links straight to the second looks.
  const [wanted] = useQueryState('view', parseAsStringLiteral(['second'] as const));
  const [view, setView] = useState<View>(history ? 'all' : officer && wanted ? wanted : 'open');
  const figures = useApi<AlertFigures>('/summary/alerts', true, 10000).data;
  const [severity, setSeverity] = useState('');
  const [opened, setOpened] = useState<Opened | null>(null);
  const cursor = useCursor();
  const drill = useDrill();
  const query = [
    VIEWS[view],
    severity && `severity=${severity}`,
    `limit=${cursor.size}`,
    cursor.cursor && `cursor=${encodeURIComponent(cursor.cursor)}`
  ]
    .filter(Boolean)
    .join('&');
  // A list opened from a graph shows what the graph counted, and no other filter.
  const alerts = useApi<AlertPage>(
    drill.active ? drillPath('/alerts', drill.query, cursor) : `/alerts?${query}`,
    true,
    5000
  );

  const columns: Columns<Alert> = [
    {
      id: 'what',
      header: t('alerts.what'),
      cell: ({ row: { original: alert } }) => (
        <button
          type='button'
          onClick={() => setOpened({ id: alert.id })}
          className='flex items-center gap-3 text-left font-medium hover:underline'
        >
          <Picture id={alert.picture_id} alt='' className='h-10 w-16 shrink-0 rounded' />
          {title(alert)}
        </button>
      )
    },
    {
      id: 'severity',
      header: t('alerts.severityLabel'),
      cell: ({ row }) => (
        <StatusDot tone={SEVERITY_TONE[row.original.severity]}>
          {t(`alerts.severity.${row.original.severity}`)}
        </StatusDot>
      )
    },
    {
      id: 'where',
      header: t('alerts.where'),
      cell: ({ row }) => `${row.original.course_code} · ${row.original.room}`
    },
    {
      id: 'student',
      header: t('alerts.student'),
      cell: ({ row }) => row.original.student?.full_name ?? '—'
    },
    {
      id: 'status',
      header: t('alerts.statusLabel'),
      cell: ({ row }) => (
        <StatusDot tone={STATUS_TONE[row.original.status]}>
          {t(`alerts.status.${row.original.status}`)}
          {row.original.needs_second_look ? ` · ${t('alerts.secondPending')}` : ''}
        </StatusDot>
      )
    },
    {
      id: 'last',
      header: t('alerts.lastSeen'),
      cell: ({ row }) => when(row.original.last_event_at)
    }
  ];

  return (
    <Page
      roles={['OFFICER', 'INVIGILATOR']}
      icon={Icons.notification}
      title={t(history ? 'alerts.history' : 'alerts.heading')}
      description={t(history ? 'alerts.historyHelp' : 'alerts.queueHelp')}
    >
      <div className='mb-4 flex flex-col gap-4'>
        <KpiRow items={alertKpis(figures, t)} />
        {!drill.active && (
          <StatusPills<View>
            label={t('alerts.show')}
            value={view}
            onChange={(next) => {
              setView(next);
              cursor.reset();
            }}
            options={
              history
                ? [
                    {
                      value: 'all',
                      label: t('common.all'),
                      count: figures && figures.dismissed + figures.escalated
                    },
                    {
                      value: 'DISMISSED',
                      label: t('alerts.views.DISMISSED'),
                      count: figures?.dismissed
                    },
                    {
                      value: 'ESCALATED',
                      label: t('alerts.views.ESCALATED'),
                      count: figures?.escalated
                    }
                  ]
                : [
                    { value: 'open', label: t('alerts.views.open'), count: figures?.open },
                    ...(officer
                      ? [
                          {
                            value: 'second' as const,
                            label: t('alerts.views.second'),
                            count: figures?.second_looks ?? undefined
                          }
                        ]
                      : [])
                  ]
            }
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
        rows={alerts.data?.items}
        loading={alerts.loading}
        error={alerts.error}
        onRetry={alerts.reload}
        cursor={cursor}
        nextCursor={alerts.data?.next_cursor}
        emptyText={t(
          history ? 'alerts.historyEmpty' : view === 'open' ? 'alerts.queueEmpty' : 'common.empty'
        )}
        toolbar={
          !drill.active && (
            <>
              <NativeSelect
                aria-label={t('alerts.severityLabel')}
                className={filterClass(Boolean(severity))}
                value={severity}
                onChange={(e) => {
                  setSeverity(e.target.value);
                  cursor.reset();
                }}
              >
                <NativeSelectOption value=''>{t('alerts.anySeverity')}</NativeSelectOption>
                {['HIGH', 'MEDIUM', 'LOW'].map((key) => (
                  <NativeSelectOption key={key} value={key}>
                    {t(`alerts.severity.${key}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </>
          )
        }
      />
      <AlertView opened={opened} onClose={() => setOpened(null)} />
    </Page>
  );
}
