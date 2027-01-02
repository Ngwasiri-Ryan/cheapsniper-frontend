'use client';

import { cn } from '@/lib/utils';

/** The main filter of a list, as pills that say how many each one holds. */
export function StatusPills<T extends string>({
  label,
  value,
  onChange,
  options
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div role='group' aria-label={label} className='flex flex-wrap gap-2'>
      {options.map((option) => (
        <button
          key={option.value}
          type='button'
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'focus-visible:ring-ring/50 flex h-8 items-center gap-2 rounded-full border px-3 text-[0.8125rem] font-medium outline-none focus-visible:ring-3',
            value === option.value
              ? 'border-brand bg-brand/10 text-brand'
              : 'text-muted-foreground hover:bg-muted'
          )}
        >
          {option.label}
          {option.count !== undefined && (
            <span className='tabular-nums opacity-70'>{option.count.toLocaleString()}</span>
          )}
        </button>
      ))}
    </div>
  );
}
