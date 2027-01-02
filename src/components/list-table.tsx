'use client';

import { useTable, type ColumnDef, type RowData } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTable } from '@/components/data-table/data-table';
import { DataTableSkeleton } from '@/components/data-table/data-table-skeleton';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { ApiError } from '@/lib/api';
import { dataTableFeatures, type DataTableFeatures } from '@/lib/data-table-features';
import { cn } from '@/lib/utils';

export type Columns<T extends RowData> = ColumnDef<DataTableFeatures, T>[];

const PAGE_SIZES = [5, 10, 25, 50];

/** Previous and next over the API's cursors, and how many rows to ask for. */
export function useCursor(initialSize = 25) {
  const [stack, setStack] = useState<string[]>([]);
  const [size, setSize] = useState(initialSize);
  return {
    cursor: stack.at(-1),
    page: stack.length + 1,
    size,
    setSize: (next: number) => {
      setSize(next);
      setStack([]);
    },
    hasPrevious: stack.length > 0,
    previous: () => setStack(stack.slice(0, -1)),
    next: (cursor: string) => setStack([...stack, cursor]),
    reset: () => setStack([])
  };
}

/**
 * The dashboard's data table, for rows the API has already filtered, sorted and paged.
 */
export function ListTable<T extends RowData>({
  columns,
  rows,
  loading,
  error,
  onRetry,
  cursor,
  nextCursor,
  toolbar,
  emptyText,
  fit,
  pageSize = 10,
  numbered,
  className
}: {
  columns: Columns<T>;
  rows: T[] | undefined;
  loading: boolean;
  error: ApiError | null;
  onRetry: () => void;
  cursor?: ReturnType<typeof useCursor>;
  nextCursor?: string | null;
  toolbar?: React.ReactNode;
  /** Says what would fill the table. */
  emptyText?: string;
  /** For a few rows: as tall as they are, instead of filling the page. */
  fit?: boolean;
  /** Rows on a page, for a list that arrived whole. */
  pageSize?: number;
  /** Numbers the rows, counting on from page to page. */
  numbered?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  const [local, setLocal] = useState({ page: 1, size: pageSize });
  // Without a cursor every row is here, and the pages are cut on this side.
  const total = rows?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / local.size));
  const page = Math.min(local.page, pages);
  const shown = useMemo(
    () => (cursor ? rows : rows?.slice((page - 1) * local.size, page * local.size)),
    [cursor, rows, page, local.size]
  );
  const size = cursor?.size ?? local.size;
  const first = ((cursor?.page ?? page) - 1) * size;
  const all: Columns<T> = numbered
    ? [
        {
          id: 'number',
          header: '#',
          cell: ({ row }) => (
            <span className='text-muted-foreground tabular-nums'>{first + row.index + 1}</span>
          )
        },
        ...columns
      ]
    : columns;
  const { table } = {
    table: useTable({
      features: dataTableFeatures,
      columns: all,
      data: shown ?? [],
      manualPagination: true,
      manualSorting: true,
      manualFiltering: true,
      enableSorting: false
    })
  };

  return (
    <div className={cn('flex flex-col gap-4', !fit && 'min-h-96 flex-1', className)}>
      {toolbar && <div className='flex flex-wrap items-center gap-2'>{toolbar}</div>}
      {error ? (
        <LoadError error={error} onRetry={onRetry} />
      ) : loading ? (
        <DataTableSkeleton columnCount={all.length} rowCount={5} withPagination={false} />
      ) : (
        <DataTable
          table={table}
          fit={fit}
          emptyText={emptyText ?? t('common.empty')}
          footer={
            total || cursor?.hasPrevious ? (
              <div className='text-muted-foreground flex flex-wrap items-center justify-between gap-2 text-[0.8125rem]'>
                <span className='tabular-nums' role='navigation' aria-label={t('pager.label')}>
                  {cursor
                    ? t('pager.page', { page: cursor.page })
                    : t('pager.of', { page, pages, count: total })}
                </span>
                <div className='flex items-center gap-2'>
                  <NativeSelect
                    size='sm'
                    aria-label={t('pager.size')}
                    value={String(size)}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (cursor) cursor.setSize(next);
                      else setLocal({ page: 1, size: next });
                    }}
                  >
                    {PAGE_SIZES.map((option) => (
                      <NativeSelectOption key={option} value={String(option)}>
                        {t('pager.perPage', { count: option })}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  <Button
                    variant='ghost'
                    size='sm'
                    disabled={cursor ? !cursor.hasPrevious : page <= 1}
                    onClick={() =>
                      cursor ? cursor.previous() : setLocal({ ...local, page: page - 1 })
                    }
                  >
                    {t('common.previous')}
                  </Button>
                  <Button
                    variant='ghost'
                    size='sm'
                    disabled={cursor ? !nextCursor : page >= pages}
                    onClick={() =>
                      cursor ? cursor.next(nextCursor!) : setLocal({ ...local, page: page + 1 })
                    }
                  >
                    {t('common.next')}
                  </Button>
                </div>
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}
