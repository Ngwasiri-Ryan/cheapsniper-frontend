'use client';

import { useTranslation } from 'react-i18next';
import { filterClass } from '@/components/filters';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { usePeriod } from '@/lib/period';
import { cn } from '@/lib/utils';

/** The From and To of an overview, and of the lists opened from it. */
export function PeriodFilter({ value }: { value: ReturnType<typeof usePeriod> }) {
  const { t } = useTranslation();
  return (
    <div className='flex flex-wrap items-center gap-2'>
      {(['from', 'to'] as const).map((key) => (
        <label
          key={key}
          className='text-muted-foreground flex items-center gap-2 text-[0.8125rem] font-medium'
        >
          {t(`period.${key}`)}
          <Input
            type='date'
            className={cn('w-36', filterClass(Boolean(value.period[key])))}
            value={value.period[key]}
            min={key === 'to' ? value.period.from || undefined : undefined}
            max={key === 'from' ? value.period.to || undefined : undefined}
            onChange={(e) => value.change(key, e.target.value)}
          />
        </label>
      ))}
      {value.set && (
        <Button variant='ghost' size='sm' onClick={value.clear}>
          {t('common.clear')}
        </Button>
      )}
    </div>
  );
}
