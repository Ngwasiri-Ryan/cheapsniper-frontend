import Link from 'next/link';
import { Icons } from '@/components/icons';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type KpiProps = {
  label: string;
  value: string | number;
  /** One line saying what is counted. */
  context: string;
  icon: (typeof Icons)[keyof typeof Icons];
  /** Where the figure is listed. Left out for a role that may not go there. */
  href?: string;
};

/** The one KPI card of the dashboard. The first of a row is lightly tinted. */
export function Kpi({
  label,
  value,
  context,
  icon: Icon,
  href,
  hero
}: KpiProps & { hero?: boolean }) {
  const card = (
    <Card
      role='group'
      aria-label={label}
      className={cn(
        'h-full',
        hero && 'bg-brand/5 ring-brand/20',
        href && 'group-hover:ring-brand/50'
      )}
    >
      <CardContent className='flex flex-col gap-1'>
        <div className='text-muted-foreground flex items-center justify-between gap-2 text-[0.8125rem] font-medium'>
          {label}
          <Icon aria-hidden className={cn('size-4 shrink-0', hero && 'text-brand')} />
        </div>
        <p
          className={cn(
            'text-[1.75rem] leading-10 font-semibold tabular-nums',
            hero && 'text-brand'
          )}
        >
          {typeof value === 'number' ? value.toLocaleString() : value}
        </p>
        <p className='text-muted-foreground text-[0.8125rem]'>{context}</p>
      </CardContent>
    </Card>
  );
  return href ? (
    <Link href={href} className='group focus-visible:ring-ring/50 rounded-xl focus-visible:ring-3'>
      {card}
    </Link>
  ) : (
    card
  );
}

/** Three to a row, two on a tablet, one on a phone. */
export function KpiRow({ items }: { items: KpiProps[] }) {
  return (
    <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
      {items.map((item, index) => (
        <Kpi key={item.label} hero={index === 0} {...item} />
      ))}
    </div>
  );
}
