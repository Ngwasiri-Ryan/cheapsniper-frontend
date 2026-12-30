'use client';

import { Icons } from '@/components/icons';
import { StatusDot } from '@/components/status-dot';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ListTable, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import type { ImportResult } from '@/lib/api-types';
import { useRun } from '@/lib/queries';

/** A CSV download. A cell that a spreadsheet would run as a formula is made plain text. */
function download(name: string, rows: (string | number)[][]) {
  const cell = (value: string | number) => {
    const text = String(value);
    return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
  };
  const csv = rows.map((row) => row.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}\r\n`], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** SCR-11: choose a file, look at what it would do, then do it. */
export function ImportScreen() {
  const { t } = useTranslation();
  const run = useRun();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  // One key for one file, so that pressing twice imports once.
  const key = useRef('');

  async function send(chosen: File, dryRun: boolean) {
    const body = new FormData();
    body.set('file', chosen);
    body.set('dry_run', String(dryRun));
    setBusy(true);
    const ok = await run(async () => {
      const answer = await api<ImportResult>('/student-imports', {
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': key.current }
      });
      setResult(answer);
    });
    setBusy(false);
    if (ok && !dryRun) toast.success(t('imports.done'));
    if (!ok) setResult(null);
  }

  const columns: Columns<ImportResult['preview'][number]> = [
    { id: 'line', header: t('imports.line'), cell: ({ row }) => row.original.line },
    { id: 'matricule', header: t('students.matricule'), cell: ({ row }) => row.original.matricule },
    { id: 'name', header: t('students.fullName'), cell: ({ row }) => row.original.full_name },
    {
      id: 'programme',
      header: t('students.programmeColumn'),
      cell: ({ row }) => row.original.programme
    },
    {
      id: 'action',
      header: t('imports.action'),
      cell: ({ row }) => (
        <StatusDot tone={row.original.action === 'add' ? 'good' : 'info'}>
          {t(`imports.actions.${row.original.action}`)}
        </StatusDot>
      )
    }
  ];

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      title={t('imports.heading')}
      description={t('imports.help')}
      action={
        <Link href='/dashboard/students' className={buttonVariants({ variant: 'ghost' })}>
          {t('students.back')}
        </Link>
      }
    >
      <Card className='max-w-xl'>
        <CardHeader>
          <CardTitle>{t('imports.file')}</CardTitle>
          <CardDescription>
            <Button
              variant='link'
              className='h-auto p-0'
              onClick={() =>
                download('students-template.csv', [
                  ['matricule', 'full_name', 'programme'],
                  ['ABC-001', 'Example Name', 'Computer Science']
                ])
              }
            >
              {t('imports.template')}
            </Button>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Input
            type='file'
            accept='.csv,text/csv'
            aria-label={t('imports.file')}
            disabled={busy}
            onChange={(event) => {
              const chosen = event.target.files?.[0] ?? null;
              event.target.value = '';
              setFile(chosen);
              setResult(null);
              key.current = crypto.randomUUID();
              if (chosen) void send(chosen, true);
            }}
          />
        </CardContent>
      </Card>
      {file && result && (
        <>
          <p role='status' className='text-sm'>
            {t(result.dry_run ? 'imports.preview' : 'imports.imported', {
              file: file.name,
              added: result.added,
              updated: result.updated,
              unchanged: result.unchanged,
              invalid: result.invalid
            })}
          </p>
          <div className='flex flex-wrap gap-2'>
            {result.dry_run && (
              <Button
                disabled={busy || result.added + result.updated === 0}
                onClick={() => void send(file, false)}
              >
                {t('imports.confirm', { count: result.added + result.updated })}
              </Button>
            )}
            {result.problems.length > 0 && (
              <Button
                variant='outline'
                onClick={() =>
                  download('import-problems.csv', [
                    ['line', 'matricule', 'reason'],
                    ...result.problems.map((p) => [
                      p.line,
                      p.matricule,
                      t(`imports.reasons.${p.reason}`)
                    ])
                  ])
                }
              >
                {t('imports.downloadProblems')}
              </Button>
            )}
          </div>
          {result.problems.length > 0 && (
            <Alert variant='destructive'>
              <Icons.warning />
              <AlertTitle>{t('imports.problems')}</AlertTitle>
              <AlertDescription>
                <ul aria-label={t('imports.problems')} className='max-h-48 overflow-y-auto'>
                  {result.problems.map((p) => (
                    <li key={p.line}>
                      {t('imports.line')} {p.line} ({p.matricule}):{' '}
                      {t(`imports.reasons.${p.reason}`)}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
          {result.preview.length > 0 && (
            <ListTable
              columns={columns}
              rows={result.preview}
              loading={false}
              error={null}
              onRetry={() => {}}
              className='min-h-96'
            />
          )}
        </>
      )}
    </Page>
  );
}
