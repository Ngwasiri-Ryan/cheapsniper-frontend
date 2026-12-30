import { Icons } from '@/components/icons';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** A figure with its name and a line saying what it counts. One per view may be the hero. */
export function Metric({
  label,
  value,
  context,
  icon: Icon,
  hero
}: {
  label: string;
  value: string;
  context: string;
  icon: (typeof Icons)[keyof typeof Icons];
  hero?: boolean;
}) {
  return (
    <Card
      role='group'
      aria-label={label}
      className={cn(
        hero ? 'bg-brand/5 ring-brand/20 sm:col-span-2 lg:col-span-6' : 'lg:col-span-3'
      )}
    >
      <CardContent className='flex flex-col gap-1'>
        <div className='text-muted-foreground flex items-center justify-between gap-2 text-[0.8125rem] font-medium'>
          {label}
          <Icon aria-hidden className={cn('size-4', hero && 'text-brand')} />
        </div>
        <p
          className={cn(
            'font-semibold tabular-nums',
            hero ? 'text-brand text-4xl' : 'text-[1.75rem] leading-10'
          )}
        >
          {value}
        </p>
        <p className='text-muted-foreground text-[0.8125rem]'>{context}</p>
      </CardContent>
    </Card>
  );
}
