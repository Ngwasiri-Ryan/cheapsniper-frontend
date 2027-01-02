'use client';

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { Choice, Words } from '@/features/alerts/choice';
import { clock, useAlertTitle } from '@/features/alerts/shared';
import type { AlertPage, IncidentDetail, Named, Outcome } from '@/lib/api-types';
import { api } from '@/lib/api';
import { ifMatch, useApi, useRun } from '@/lib/queries';

export type CaseForm = 'assign' | 'decline' | 'void' | 'add' | 'appeal' | 'hold' | 'release';

type Props = { incident: IncidentDetail; done: () => void };

/** Sends one change to the case, with the version it was read at. */
function useChange(incident: IncidentDetail, done: () => void) {
  const run = useRun();
  return async (path: string, body: unknown, message: string, method = 'POST') => {
    const ok = await run(
      () =>
        api(`/incidents/${incident.id}/${path}`, {
          method,
          body,
          headers: { ...ifMatch(incident.version), 'Idempotency-Key': crypto.randomUUID() }
        }),
      message
    );
    if (ok) done();
  };
}

function Buttons({
  submit,
  disabled,
  onCancel
}: {
  submit: string;
  disabled?: boolean;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className='flex justify-end gap-2'>
      <Button type='button' variant='ghost' onClick={onCancel}>
        {t('common.cancel')}
      </Button>
      <Button type='submit' disabled={disabled}>
        {submit}
      </Button>
    </div>
  );
}

const submit = (work: () => unknown) => (event: FormEvent) => {
  event.preventDefault();
  void work();
};

/** Only people BR-09 allows are offered. */
function useReviewers(incident: IncidentDetail) {
  const { t } = useTranslation();
  const list = useApi<{ items: Named[] }>(`/incidents/${incident.id}/reviewers`);
  const options: [string, string][] = [
    ['', t('cases.chooseReviewer')],
    ...(list.data?.items ?? []).map((p) => [p.id, p.full_name] as [string, string])
  ];
  return { options, nobody: list.data?.items.length === 0 };
}

function AssignForm({ incident, done }: Props) {
  const { t } = useTranslation();
  const change = useChange(incident, done);
  const { options, nobody } = useReviewers(incident);
  const [reviewer, setReviewer] = useState('');
  return (
    <form onSubmit={submit(() => change('assign', { reviewer_id: reviewer }, t('cases.assigned')))}>
      <FieldGroup>
        <Choice
          id='case-reviewer'
          label={t('cases.reviewer')}
          value={reviewer}
          onChange={setReviewer}
          options={options}
        />
        {nobody && <p className='text-muted-foreground text-sm'>{t('cases.noReviewer')}</p>}
        <Buttons submit={t('cases.assign')} disabled={!reviewer} onCancel={done} />
      </FieldGroup>
    </form>
  );
}

function ReasonForm({
  incident,
  done,
  path,
  method,
  body,
  button,
  message
}: Props & {
  path: string;
  method?: string;
  body: (reason: string) => unknown;
  button: string;
  message: string;
}) {
  const { t } = useTranslation();
  const change = useChange(incident, done);
  const [reason, setReason] = useState('');
  return (
    <form onSubmit={submit(() => change(path, body(reason.trim()), message, method))}>
      <FieldGroup>
        <Words
          id='case-reason'
          label={t('common.reason')}
          value={reason}
          onChange={setReason}
          maxLength={500}
          required
        />
        <Buttons submit={button} disabled={!reason.trim()} onCancel={done} />
      </FieldGroup>
    </form>
  );
}

function AppealForm({ incident, done }: Props) {
  const { t } = useTranslation();
  const change = useChange(incident, done);
  const { options, nobody } = useReviewers(incident);
  const [reviewer, setReviewer] = useState('');
  const [reason, setReason] = useState('');
  return (
    <form
      onSubmit={submit(() =>
        change('appeal', { reason: reason.trim(), reviewer_id: reviewer }, t('cases.appealed'))
      )}
    >
      <FieldGroup>
        <Words
          id='appeal-reason'
          label={t('cases.appealReason')}
          value={reason}
          onChange={setReason}
          maxLength={1000}
          required
        />
        <Choice
          id='appeal-reviewer'
          label={t('cases.reviewer')}
          value={reviewer}
          onChange={setReviewer}
          options={options}
        />
        {nobody && <p className='text-muted-foreground text-sm'>{t('cases.noReviewer')}</p>}
        <Buttons
          submit={t('cases.recordAppeal')}
          disabled={!reviewer || !reason.trim()}
          onCancel={done}
        />
      </FieldGroup>
    </form>
  );
}

function AddForm({ incident, done }: Props) {
  const { t } = useTranslation();
  const change = useChange(incident, done);
  const title = useAlertTitle();
  const [chosen, setChosen] = useState<string[]>([]);
  const open = useApi<AlertPage>(
    `/alerts?exam_room_id=${incident.exam_room_id}&status=NEW&status=ACKNOWLEDGED&limit=100`
  );
  const items = (open.data?.items ?? []).filter(
    (a) => !a.student || !incident.student || a.student.id === incident.student.id
  );
  return (
    <form onSubmit={submit(() => change('alerts', { alert_ids: chosen }, t('cases.alertsAdded')))}>
      <FieldGroup>
        {items.length === 0 ? (
          <p className='text-muted-foreground text-sm'>{t('cases.noOpenAlerts')}</p>
        ) : (
          <fieldset className='flex max-h-52 flex-col gap-2 overflow-y-auto text-sm'>
            <legend className='mb-2 font-medium'>{t('alerts.addToCase')}</legend>
            {items.map((alert) => (
              <label key={alert.id} className='flex items-center gap-2'>
                <input
                  type='checkbox'
                  checked={chosen.includes(alert.id)}
                  onChange={(e) =>
                    setChosen(
                      e.target.checked
                        ? [...chosen, alert.id]
                        : chosen.filter((id) => id !== alert.id)
                    )
                  }
                />
                {title(alert)} · {clock(alert.last_event_at)}
              </label>
            ))}
          </fieldset>
        )}
        <Buttons submit={t('cases.addAlerts')} disabled={chosen.length === 0} onCancel={done} />
      </FieldGroup>
    </form>
  );
}

export function CaseAction({ name, ...props }: Props & { name: CaseForm }) {
  const { t } = useTranslation();
  if (name === 'assign') return <AssignForm {...props} />;
  if (name === 'appeal') return <AppealForm {...props} />;
  if (name === 'add') return <AddForm {...props} />;
  const reasons = {
    decline: {
      path: 'decline',
      body: (reason: string) => ({ reason }),
      button: t('cases.decline'),
      message: t('cases.declined')
    },
    void: {
      path: 'void',
      body: (reason: string) => ({ reason }),
      button: t('cases.void'),
      message: t('cases.voided')
    },
    hold: {
      path: 'legal-hold',
      method: 'PUT',
      body: (reason: string) => ({ hold: true, reason }),
      button: t('cases.hold'),
      message: t('cases.nowHeld')
    },
    release: {
      path: 'legal-hold',
      method: 'PUT',
      body: (reason: string) => ({ hold: false, reason }),
      button: t('cases.askRelease'),
      message: t('cases.releaseAsked')
    }
  };
  return <ReasonForm {...props} {...reasons[name]} />;
}

const OUTCOMES: Outcome[] = ['CONFIRMED', 'DISMISSED', 'INCONCLUSIVE'];

/** UC-11: the decision, with its reason. Nothing is chosen in advance. */
export function DecisionForm({ incident }: { incident: IncidentDetail }) {
  const { t } = useTranslation();
  const change = useChange(incident, () => {});
  const [outcome, setOutcome] = useState('');
  const [why, setWhy] = useState('');
  const short = why.trim().length < 20;
  return (
    <form
      onSubmit={submit(() =>
        change('decisions', { outcome, justification: why.trim() }, t('cases.decided'))
      )}
    >
      <FieldGroup>
        <fieldset className='flex flex-wrap gap-4 text-sm'>
          <legend className='mb-2 font-medium'>{t('cases.decision')}</legend>
          {OUTCOMES.map((key) => (
            <label key={key} className='flex items-center gap-2'>
              <input
                type='radio'
                name='outcome'
                value={key}
                checked={outcome === key}
                onChange={() => setOutcome(key)}
              />
              {t(`cases.outcomes.${key}`)}
            </label>
          ))}
        </fieldset>
        <Words
          id='justification'
          label={t('cases.justification')}
          value={why}
          onChange={setWhy}
          maxLength={4000}
          required
        />
        <div>
          <Button type='submit' disabled={!outcome || short}>
            {t('cases.submit')}
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
