'use client';

import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import type { Exam, Page, Rule, User } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import type { Save } from './use-exam-saver';

export function RulesStep({ exam, save, saving }: { exam: Exam; save: Save; saving: boolean }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Rule[] | null>(null);
  const rules = (saving && draft) || exam.rules;
  const users = useApi<Page<User>>('/users?limit=200');
  const [person, setPerson] = useState('');
  const [reason, setReason] = useState('');

  const change = (type: Rule['event_type'], values: Partial<Rule>) => {
    const next = rules.map((r) => (r.event_type === type ? { ...r, ...values } : r));
    setDraft(next);
    void save('PUT', `/exams/${exam.id}/rules`, { rules: next });
  };
  const current = exam.conflicts.map(({ user_id, reason }) => ({ user_id, reason }));
  const putConflicts = (conflicts: { user_id: string; reason: string }[]) =>
    save('PUT', `/exams/${exam.id}/conflicts`, { conflicts });

  async function addConflict(event: FormEvent) {
    event.preventDefault();
    const next = [...current.filter((c) => c.user_id !== person), { user_id: person, reason }];
    if (await putConflicts(next)) {
      setPerson('');
      setReason('');
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{t('wizard.detections')}</CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col items-start gap-3'>
          {rules.map((rule) => (
            <div
              key={rule.event_type}
              role='group'
              aria-label={t(`rules.${rule.event_type}`)}
              className='border-border/60 flex w-full flex-wrap items-center gap-4 border-b pb-3'
            >
              <span className='min-w-48 font-medium'>{t(`rules.${rule.event_type}`)}</span>
              <Switch
                aria-label={t('wizard.detect')}
                checked={rule.enabled}
                onCheckedChange={(enabled) => change(rule.event_type, { enabled })}
              />
              <NativeSelect
                aria-label={t('wizard.sensitivity')}
                value={rule.sensitivity}
                onChange={(e) =>
                  change(rule.event_type, { sensitivity: e.target.value as Rule['sensitivity'] })
                }
              >
                {['LOW', 'MEDIUM', 'HIGH'].map((level) => (
                  <NativeSelectOption key={level} value={level}>
                    {t(`wizard.levels.${level}`)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('wizard.conflicts')}</CardTitle>
          <CardDescription>{t('wizard.conflictsHelp')}</CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-3'>
          {exam.conflicts.map((conflict) => (
            <div key={conflict.user_id} className='flex items-center justify-between gap-3 text-sm'>
              <span>
                {conflict.full_name}: {conflict.reason}
              </span>
              <Button
                size='sm'
                variant='ghost'
                onClick={() =>
                  void putConflicts(current.filter((c) => c.user_id !== conflict.user_id))
                }
              >
                {t('wizard.remove', { name: conflict.full_name })}
              </Button>
            </div>
          ))}
          <form onSubmit={addConflict} className='flex flex-wrap items-center gap-3'>
            <NativeSelect
              aria-label={t('wizard.person')}
              value={person}
              required
              onChange={(e) => setPerson(e.target.value)}
            >
              <NativeSelectOption value=''>{t('wizard.choosePerson')}</NativeSelectOption>
              {users.data?.items.map((u) => (
                <NativeSelectOption key={u.id} value={u.id}>
                  {u.full_name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <Input
              aria-label={t('wizard.reason')}
              placeholder={t('wizard.reason')}
              className='max-w-xs'
              value={reason}
              required
              maxLength={100}
              onChange={(e) => setReason(e.target.value)}
            />
            <Button type='submit' variant='outline'>
              {t('wizard.addConflict')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
