'use client';

import { filterClass } from '@/components/filters';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { AuditEntry, Page as ApiPage } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';

/** SCR-22. */
export function AuditScreen() {
  const { t } = useTranslation();
  const [action, setAction] = useState('');
  const cursor = useCursor();
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (action) params.set('action', action);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const log = useApi<ApiPage<AuditEntry>>(`/audit-log?${params}`);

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
      title={t('audit.heading')}
      description={t('audit.description')}
    >
      <ListTable
        columns={columns}
        rows={log.data?.items}
        loading={log.loading}
        error={log.error}
        onRetry={log.reload}
        cursor={cursor}
        nextCursor={log.data?.next_cursor}
        emptyText={t(action ? 'empty.search' : 'empty.audit')}
        toolbar={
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
        }
      />
    </Page>
  );
}
