'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Planning } from '@/lib/api-types';
import { cn } from '@/lib/utils';

/** A titled card that says in words what to do when there is nothing to draw. */
export function ChartCard({
  title,
  description,
  empty,
  children
}: {
  title: string;
  description: string;
  empty?: string | false;
  children: React.ReactNode;
}) {
  return (
    <Card role='group' aria-label={title}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className='flex flex-col gap-3'>
        {empty ? <p className='text-muted-foreground text-sm'>{empty}</p> : children}
      </CardContent>
    </Card>
  );
}

/** A count, as a link to what it counted when there is something to open. */
function Figure({ value, name, href }: { value: number; name: string; href?: string }) {
  if (!href || !value) return value.toLocaleString();
  return (
    <Link href={href} aria-label={`${name}: ${value}`} className='text-brand hover:underline'>
      {value.toLocaleString()}
    </Link>
  );
}

/** One bar cut into parts, with every part named and counted below it. */
export function SplitBar({
  parts
}: {
  /** `href` opens what a part counted. */
  parts: { name: string; value: number; color: string; href?: string }[];
}) {
  return (
    <>
      <div aria-hidden className='flex h-3 gap-0.5 overflow-hidden rounded-full'>
        {parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <span
              key={part.name}
              title={`${part.name}: ${part.value.toLocaleString()}`}
              className={cn('min-w-1', part.color)}
              style={{ flexGrow: part.value, flexBasis: 0 }}
            />
          ))}
      </div>
      <dl className='divide-border/60 flex flex-col divide-y text-sm'>
        {parts.map((part) => (
          <div key={part.name} className='flex items-center justify-between gap-3 py-1.5'>
            <dt className='flex items-center gap-1.5'>
              <span aria-hidden className={cn('size-2 rounded-full', part.color)} />
              {part.name}
            </dt>
            <dd className='tabular-nums'>
              <Figure value={part.value} name={part.name} href={part.href} />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** How far students have come: each bar is a share of everyone registered. */
export function Funnel({ steps }: { steps: { name: string; value: number; href?: string }[] }) {
  const all = steps[0]?.value ?? 0;
  return (
    <ul className='flex flex-col gap-3 text-sm'>
      {steps.map((step) => (
        <li key={step.name} className='flex flex-col gap-1'>
          <span className='flex justify-between gap-3'>
            <span>{step.name}</span>
            <span className='tabular-nums'>
              <Figure value={step.value} name={step.name} href={step.href} />
            </span>
          </span>
          <span aria-hidden className='bg-brand/10 h-2 overflow-hidden rounded-full'>
            <span
              className='bg-brand block h-full rounded-full'
              style={{ width: `${all ? (step.value / all) * 100 : 0}%` }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Weekday (Monday first) by start hour, in the reader's own time zone. */
export function bySlot(slots: Planning['slots']) {
  const counts = new Map<string, number>();
  for (const slot of slots) {
    const at = new Date(slot.starts_at);
    const key = `${(at.getDay() + 6) % 7}-${at.getHours()}`;
    counts.set(key, (counts.get(key) ?? 0) + slot.exams);
  }
  const hours = [...new Set([...counts.keys()].map((key) => Number(key.split('-')[1])))].sort(
    (a, b) => a - b
  );
  return { counts, hours, most: Math.max(0, ...counts.values()) };
}

export function Heatmap({
  slots,
  label,
  link
}: {
  slots: Planning['slots'];
  label: string;
  /** Opens the exams of one day and hour. */
  link?: (weekday: number, hour: number, day: string) => string;
}) {
  const { t } = useTranslation();
  const { counts, hours, most } = bySlot(slots);
  // 1 to 7 January 2024 ran Monday to Sunday.
  const days = Array.from({ length: 7 }, (_, day) =>
    new Date(2024, 0, day + 1).toLocaleDateString(undefined, { weekday: 'short' })
  );
  return (
    <div className='overflow-x-auto'>
      <table aria-label={label} className='w-full border-separate border-spacing-0.5 text-sm'>
        <thead>
          <tr className='text-muted-foreground text-[0.8125rem]'>
            <th scope='col' className='text-left font-medium'>
              {t('analytics.day')}
            </th>
            {hours.map((hour) => (
              <th key={hour} scope='col' className='font-medium tabular-nums'>
                {String(hour).padStart(2, '0')}:00
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {days.map((day, index) => (
            <tr key={day}>
              <th scope='row' className='text-muted-foreground pr-2 text-left font-normal'>
                {day}
              </th>
              {hours.map((hour) => {
                const count = counts.get(`${index}-${hour}`) ?? 0;
                // Darker means more. Capped so that the figure stays readable on top.
                const share = count ? 10 + (count / most) * 35 : 4;
                return (
                  <td
                    key={hour}
                    title={t('analytics.slot', { count, day, hour: `${hour}:00` })}
                    className='h-8 min-w-12 rounded-sm text-center tabular-nums'
                    style={{
                      backgroundColor: `color-mix(in oklab, var(--brand) ${share}%, transparent)`
                    }}
                  >
                    {count && link ? (
                      <Link href={link(index + 1, hour, day)} className='block hover:underline'>
                        {count}
                      </Link>
                    ) : (
                      count || ''
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
