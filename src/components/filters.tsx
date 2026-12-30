import { Icons } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** How a filter in a toolbar looks: quiet until it is in use, then lightly accented. */
export const filterClass = (active: boolean) =>
  cn(
    'border-transparent shadow-none hover:bg-muted',
    active ? 'bg-brand/10 text-brand hover:bg-brand/10' : 'bg-muted/60'
  );

export function SearchInput({
  label,
  value,
  onChange,
  maxLength = 100
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
}) {
  return (
    <div className='relative w-full max-w-xs'>
      <Icons.search
        aria-hidden
        className='text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2'
      />
      <Input
        type='search'
        aria-label={label}
        placeholder={label}
        className={cn('pl-8', filterClass(Boolean(value)))}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
