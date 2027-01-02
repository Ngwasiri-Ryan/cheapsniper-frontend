'use client';

import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

/** Says that a list shows one part of a graph, and gives the way back to all of it. */
export function DrillBar({ label, onClear }: { label: string; onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role='status'
      className='border-brand/30 bg-brand/5 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm'
    >
      <span>
        {t('drill.showing')} <strong className='font-medium'>{label}</strong>
      </span>
      <Button variant='ghost' size='sm' onClick={onClear}>
        {t('drill.clear')}
      </Button>
    </div>
  );
}
