'use client';

import { filterClass } from '@/components/filters';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { StatusPills } from '@/components/status-pills';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { AuditEntry, AuditFigures, Page as ApiPage } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { DrillBar } from '@/components/drill-bar';
import { drillPath, useDrill } from '@/lib/drill';
import { auditKpis } from './kpis';

/** SCR-22. */
export function AuditScreen() {
  const { t } = useTranslation();
  const [action, setAction] = useState('');
  const cursor = useCursor();
  const figures = useApi<AuditFigures>('/summary/audit', true, 30000).data;
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (action) params.set('action', action);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const drill = useDrill();
  // A list opened from a graph shows what the graph counted, and no other filter.
  const log = useApi<ApiPage<AuditEntry>>(
    drill.active ? drillPath('/audit-log', drill.query, cursor) : `/audit-log?${params}`
  );

  const columns: Columns<AuditEntry> = [
    { id: 'time', header: t('audit.time'), cell: ({ row }) => when(row.original.at) },
    { id: 'user', header: t('audit.user'), cell: ({ row }) => row.original.actor_name ?? '—' },
    { id: 'role', header: t('audit.role'), cell: ({ row }) => row.original.role ?? '—' },
    { id: 'action', header: t('audit.action'), cell: ({ row }) => row.original.action },
    { id: 'object', header: t('audit.object'), cell: ({ row }) => row.original.object_type },
    { id: 'address', header: t('audit.address'), cell: ({ row }) => row.original.ip ?? '—' },
    {
      id: 'details',
      header: t('audit.details'),
      cell: ({ row }) => (
        <Popover>
          <PopoverTrigger render={<Button variant='ghost' size='sm' />}>
            {t('audit.show')}
          </PopoverTrigger>
          <PopoverContent className='w-96'>
            <pre className='overflow-x-auto text-xs'>
              {JSON.stringify({ id: row.original.object_id, ...row.original.details }, null, 1)}
            </pre>
          </PopoverContent>
        </Popover>
      )
    }
  ];

  return (
    <Page
      roles={['ADMIN', 'AUDITOR']}
      icon={Icons.page}
      title={t('audit.heading')}
      description={t('audit.description')}
    >
      <div className='mb-4 flex flex-col gap-4'>
        <KpiRow items={auditKpis(figures, t)} />
        {!drill.active && (
          <StatusPills<string>
            label={t('audit.show_')}
            value={action}
            onChange={(value) => {
              setAction(value);
              cursor.reset();
            }}
            options={[
              { value: '', label: t('common.all'), count: figures?.total },
              {
                value: 'auth.sign_in',
                label: t('audit.pills.signIns'),
                count: figures?.all_sign_ins
              },
              {
                value: 'auth.sign_in_failed',
                label: t('audit.pills.failed'),
                count: figures?.all_failed
              },
              {
                value: 'evidence.viewed',
                label: t('audit.pills.evidence'),
                count: figures?.all_evidence_views
              },
              {
                value: 'student.photo_viewed',
                label: t('audit.pills.photos'),
                count: figures?.all_photo_views
              }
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
        rows={log.data?.items}
        loading={log.loading}
        error={log.error}
        onRetry={log.reload}
        cursor={cursor}
        nextCursor={log.data?.next_cursor}
        emptyText={t(action ? 'empty.search' : 'empty.audit')}
        toolbar={
          !drill.active && (
            <Input
              className={cn('max-w-xs', filterClass(Boolean(action)))}
              aria-label={t('audit.filter')}
              placeholder={t('audit.filter')}
              maxLength={60}
              value={action}
              onChange={(e) => {
                setAction(e.target.value.trim());
                cursor.reset();
              }}
            />
          )
        }
      />
    </Page>
  );
}
