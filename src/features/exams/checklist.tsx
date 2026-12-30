'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { Exam } from '@/lib/api-types';

/** What API-64 will ask for. The server checks again when the exam is scheduled. */
export function useReadiness(exam: Exam) {
  const [now] = useState(() => Date.now());
  return [
    ['rooms', exam.rooms.length > 0],
    ['invigilators', exam.rooms.length > 0 && exam.rooms.every((r) => r.invigilators.length > 0)],
    ['students', exam.student_count > 0],
    ['future', Date.parse(exam.starts_at) > now]
  ] as const;
}

export function Checklist({ exam }: { exam: Exam }) {
  const { t } = useTranslation();
  const checks = useReadiness(exam);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('wizard.check')}</CardTitle>
      </CardHeader>
      <CardContent className='flex flex-col items-start gap-3'>
        <ul className='grid w-full gap-2 text-sm sm:grid-cols-2'>
          {checks.map(([name, passed]) => (
            <li key={name} className='flex items-center gap-2'>
              {passed ? (
                <Icons.circleCheck className='text-brand size-4' />
              ) : (
                <Icons.close className='text-destructive size-4' />
              )}
              {t(`wizard.checks.${name}`)}: {t(passed ? 'wizard.pass' : 'wizard.fail')}
            </li>
          ))}
        </ul>
        {exam.without_consent > 0 && (
          <p className='text-muted-foreground text-sm'>
            {t('wizard.noConsent', { count: exam.without_consent })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
