'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { StatusDot } from '@/components/status-dot';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { History, Sightings } from '@/features/alerts/alert-dialog';
import { useAlertTitle } from '@/features/alerts/shared';
import type { IncidentDetail } from '@/lib/api-types';
import { api, apiFile, ApiError } from '@/lib/api';
import { when } from '@/lib/dates';
import { ifMatch, useApi, useErrorText, useRun } from '@/lib/queries';
import { CaseAction, DecisionForm, type CaseForm } from './case-forms';
import { CASE_TONE } from './shared';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card role='region' aria-label={title}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className='flex flex-col gap-3 text-sm'>{children}</CardContent>
    </Card>
  );
}

function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className='flex flex-col'>
      <dt className='text-muted-foreground text-[0.8125rem] font-medium'>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Actions({ incident }: { incident: IncidentDetail }) {
  const { t } = useTranslation();
  const run = useRun();
  const router = useRouter();
  const errorText = useErrorText();
  const [form, setForm] = useState<{ name: CaseForm; incident: IncidentDetail } | null>(null);
  const may = incident.may;
  const button = (name: CaseForm, label: string) => (
    <Button size='sm' variant='outline' onClick={() => setForm({ name, incident })}>
      {label}
    </Button>
  );

  async function letter(handedOver: boolean) {
    try {
      const file = await apiFile(
        `/incidents/${incident.id}/outcome-letter${handedOver ? '?handed_over=true' : ''}`
      );
      const url = URL.createObjectURL(file);
      const link = Object.assign(document.createElement('a'), {
        href: url,
        download: `${incident.reference}.pdf`
      });
      link.click();
      URL.revokeObjectURL(url);
      if (handedOver) toast.success(t('cases.notified'));
    } catch (error) {
      toast.error(errorText(error as ApiError));
    }
    // Saying it was handed over changes the case, so the screen reads it again.
    await run(() => Promise.resolve());
  }

  const titles: Record<CaseForm, string> = {
    assign: t('cases.assign'),
    decline: t('cases.decline'),
    void: t('cases.void'),
    add: t('cases.addAlerts'),
    appeal: t('cases.recordAppeal'),
    hold: t('cases.hold'),
    release: t('cases.askRelease')
  };
  return (
    <div className='flex flex-wrap gap-2'>
      {may.assign && button('assign', t(incident.reviewer ? 'cases.reassign' : 'cases.assign'))}
      {may.add_alerts && button('add', t('cases.addAlerts'))}
      {may.appeal && button('appeal', t('cases.recordAppeal'))}
      {may.letter && (
        <>
          <Button size='sm' variant='outline' onClick={() => void letter(false)}>
            {t('cases.letter')}
          </Button>
          {!incident.notified_at && (
            <Button size='sm' onClick={() => void letter(true)}>
              {t('cases.handedOver')}
            </Button>
          )}
        </>
      )}
      {may.hold && button('hold', t('cases.hold'))}
      {may.request_release && button('release', t('cases.askRelease'))}
      {may.approve_release && (
        <Button
          size='sm'
          onClick={() =>
            void run(
              () =>
                api(`/incidents/${incident.id}/legal-hold/release-approval`, {
                  method: 'POST',
                  headers: ifMatch(incident.version)
                }),
              t('cases.releaseApproved')
            )
          }
        >
          {t('cases.approveRelease')}
        </Button>
      )}
      {may.decline && button('decline', t('cases.decline'))}
      {may.void && button('void', t('cases.void'))}
      <Dialog open={form !== null} onOpenChange={(next) => !next && setForm(null)}>
        <DialogContent>
          {form && (
            <>
              <DialogHeader>
                <DialogTitle>{titles[form.name]}</DialogTitle>
              </DialogHeader>
              <CaseAction
                name={form.name}
                incident={form.incident}
                done={() => {
                  setForm(null);
                  // A case given back is no longer theirs to see.
                  if (form.name === 'decline') router.push('/dashboard/cases');
                }}
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Case({ incident }: { incident: IncidentDetail }) {
  const { t } = useTranslation();
  const title = useAlertTitle();
  return (
    <div className='flex flex-col gap-4'>
      <div className='flex flex-wrap items-center gap-4 text-sm font-medium'>
        <StatusDot tone={CASE_TONE[incident.status]}>
          {t(`cases.states.${incident.status}`)}
        </StatusDot>
        {incident.outcome && <span>{t(`cases.outcomes.${incident.outcome}`)}</span>}
        {incident.legal_hold && <StatusDot tone='bad'>{t('cases.held')}</StatusDot>}
      </div>
      <Actions incident={incident} />
      <div className='grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]'>
        <div className='flex flex-col gap-4'>
          {incident.alerts.map((alert) => (
            <Section key={alert.id} title={`${title(alert)} · ${when(alert.first_event_at)}`}>
              <div className='grid gap-4 md:grid-cols-2'>
                <Sightings events={alert.events} />
                <History actions={alert.actions} />
              </div>
            </Section>
          ))}
        </div>
        <div className='flex flex-col gap-4 self-start'>
          <Section title={t('cases.about')}>
            <dl className='flex flex-col gap-3'>
              <Fact name={t('alerts.student')}>
                {incident.student
                  ? `${incident.student.full_name} (${incident.student.matricule})`
                  : t('alerts.nobody')}
              </Fact>
              <Fact name={t('cases.exam')}>
                {incident.course_code} {incident.course_name} · {incident.room}
              </Fact>
              <Fact name={t('alerts.summary')}>{incident.summary}</Fact>
              <Fact name={t('cases.openedBy')}>
                {incident.opened_by} · {when(incident.opened_at)}
              </Fact>
              <Fact name={t('cases.reviewer')}>{incident.reviewer?.full_name ?? '—'}</Fact>
              {incident.student && (
                <Fact name={t('attendance.status')}>
                  {incident.attendance
                    ? t(`attendance.states.${incident.attendance.status}`)
                    : t('attendance.states.ABSENT')}
                  {incident.attendance?.arrived_late ? ` · ${t('attendance.late')}` : ''}
                </Fact>
              )}
              {incident.breaks.map((out) => (
                <Fact key={out.left_at} name={t('attendance.break')}>
                  {when(out.left_at)} –{' '}
                  {out.returned_at ? when(out.returned_at) : t('attendance.notBack')}
                  {` · ${out.reason}`}
                </Fact>
              ))}
              {incident.void_reason && <Fact name={t('cases.void')}>{incident.void_reason}</Fact>}
              {incident.appeal_reason && (
                <Fact name={t('cases.appealReason')}>{incident.appeal_reason}</Fact>
              )}
              {incident.notified_at && (
                <Fact name={t('cases.toldOn')}>
                  {when(incident.notified_at)} ·{' '}
                  {t('cases.appealUntil', { date: incident.appeal_deadline })}
                </Fact>
              )}
              {incident.legal_hold && <Fact name={t('cases.hold')}>{incident.hold_reason}</Fact>}
              {incident.release_requested_by && (
                <Fact name={t('cases.release')}>
                  {incident.release_approved_by && incident.release_at
                    ? t('cases.releaseOn', { date: when(incident.release_at) })
                    : t('cases.releaseWaiting', { name: incident.release_requested_by })}
                </Fact>
              )}
            </dl>
          </Section>
          {(incident.may.decide || incident.decisions.length > 0) && (
            <Section title={t('cases.decisions')}>
              {incident.decisions.map((decision) => (
                <div key={decision.at} className='flex flex-col'>
                  <span className='font-medium'>
                    {t(`cases.outcomes.${decision.outcome}`)}
                    {decision.is_appeal ? ` · ${t('cases.onAppeal')}` : ''}
                  </span>
                  <span className='text-muted-foreground'>
                    {decision.reviewer} · {when(decision.at)}
                  </span>
                  <p>{decision.justification}</p>
                </div>
              ))}
              {incident.may.decide && <DecisionForm key={incident.version} incident={incident} />}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

/** SCR-17. What the reader may do comes from the server. */
export function CaseScreen() {
  const { t } = useTranslation();
  const { caseId } = useParams<{ caseId: string }>();
  // Not on a timer: each reading of a case is recorded (BR-26). Changes arrive by the stream.
  const found = useApi<IncidentDetail>(`/incidents/${caseId}`);
  return (
    <Page
      roles={['ADMIN', 'OFFICER', 'REVIEWER']}
      title={found.data?.reference ?? t('cases.heading')}
      description={t('alerts.observed')}
    >
      {found.data ? (
        <Case incident={found.data} />
      ) : found.error ? (
        <LoadError error={found.error} onRetry={found.reload} />
      ) : (
        <Skeleton className='h-64 w-full' />
      )}
    </Page>
  );
}
