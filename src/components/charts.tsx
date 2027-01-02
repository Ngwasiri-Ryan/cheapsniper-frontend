'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart';

export type Series = { key: string; name: string; color: string };
/** One category of a chart: its name and a figure for each series. */
export type Row = { name: string } & Record<string, string | number>;

const config = (series: Series[]) =>
  Object.fromEntries(
    series.map((one) => [one.key, { label: one.name, color: one.color }])
  ) satisfies ChartConfig;

/** Where a part of a graph leads: the row by position and the series by key. */
type PartLink = (row: number, series: string) => string | undefined;

const Parts = createContext<PartLink | undefined>(undefined);

/** Opens the list behind a part, if that part leads anywhere. */
function useOpen() {
  const link = useContext(Parts);
  const router = useRouter();
  return {
    linked: Boolean(link),
    open: (row: number, series: string) => {
      const href = link?.(row, series);
      if (href) router.push(href);
    }
  };
}

/** A titled graph with its figures as a table, and a way to the list behind it. */
export function Graph({
  title,
  description,
  series,
  rows,
  empty,
  href,
  hrefLabel,
  link,
  children
}: {
  title: string;
  description: string;
  series: Series[];
  rows: Row[];
  /** Said in place of the graph when there is nothing to draw. */
  empty: string;
  href?: string;
  hrefLabel?: string;
  /** Makes each part, and its figure in the table, open the records it counted. */
  link?: PartLink;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  const nothing = !rows.some((row) => series.some((one) => Number(row[one.key]) > 0));
  return (
    <Card role='group' aria-label={title}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className='flex flex-1 flex-col gap-3'>
        {nothing ? (
          <p className='text-muted-foreground text-sm'>{empty}</p>
        ) : (
          <>
            <Parts.Provider value={link}>{children}</Parts.Provider>
            {link && <p className='text-muted-foreground text-xs'>{t('drill.hint')}</p>}
            {series.length > 1 && (
              <ul className='flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem]'>
                {series.map((one) => (
                  <li key={one.key} className='flex items-center gap-1.5'>
                    <span
                      aria-hidden
                      className='size-2 rounded-full'
                      style={{ background: one.color }}
                    />
                    {one.name}
                  </li>
                ))}
              </ul>
            )}
            <details className='text-[0.8125rem]'>
              <summary className='text-muted-foreground cursor-pointer'>
                {t('charts.table')}
              </summary>
              <div className='overflow-x-auto'>
                <table className='mt-2 w-full' aria-label={title}>
                  <thead>
                    <tr className='text-muted-foreground'>
                      <th scope='col'>
                        <span className='sr-only'>{t('charts.category')}</span>
                      </th>
                      {series.map((one) => (
                        <th key={one.key} scope='col' className='text-right font-medium'>
                          {one.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className='tabular-nums'>
                    {rows.map((row, index) => (
                      <tr key={row.name} className='border-border/60 border-t'>
                        <th scope='row' className='py-1 text-left font-normal'>
                          {row.name}
                        </th>
                        {series.map((one) => {
                          const count = Number(row[one.key]);
                          const to = count > 0 ? link?.(index, one.key) : undefined;
                          return (
                            <td key={one.key} className='text-right'>
                              {to ? (
                                <Link
                                  href={to}
                                  aria-label={`${row.name}, ${one.name}: ${count}`}
                                  className='text-brand hover:underline'
                                >
                                  {count.toLocaleString()}
                                </Link>
                              ) : (
                                count.toLocaleString()
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
        {href && (
          <Link href={href} className='text-brand mt-auto text-[0.8125rem] hover:underline'>
            {hrefLabel}
          </Link>
        )}
      </CardContent>
    </Card>
  );
}

/** Long categories down the side, each bar split into its series. */
export function StackedBars({ series, rows }: { series: Series[]; rows: Row[] }) {
  const { linked, open } = useOpen();
  return (
    <ChartContainer
      config={config(series)}
      className='aspect-auto w-full'
      style={{ height: Math.max(160, rows.length * 34 + 40) }}
    >
      <BarChart data={rows} layout='vertical' accessibilityLayer>
        <CartesianGrid horizontal={false} />
        <XAxis type='number' allowDecimals={false} tickLine={false} axisLine={false} />
        <YAxis type='category' dataKey='name' width={140} tickLine={false} axisLine={false} />
        <ChartTooltip content={<ChartTooltipContent className='min-w-44' />} />
        {series.map((one) => (
          <Bar
            key={one.key}
            dataKey={one.key}
            stackId='all'
            fill={one.color}
            stroke='var(--card)'
            strokeWidth={2}
            maxBarSize={22}
            cursor={linked ? 'pointer' : undefined}
            onClick={(_, index) => open(index, one.key)}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}

/** One measure over time. */
export function Trend({ series, rows }: { series: Series; rows: Row[] }) {
  const { linked, open } = useOpen();
  return (
    <ChartContainer config={config([series])} className='aspect-auto h-56 w-full'>
      <AreaChart
        data={rows}
        accessibilityLayer
        className={linked ? 'cursor-pointer' : undefined}
        onClick={(state) => {
          if (state.activeTooltipIndex != null) open(Number(state.activeTooltipIndex), series.key);
        }}
      >
        <CartesianGrid vertical={false} />
        <XAxis dataKey='name' tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
        <ChartTooltip content={<ChartTooltipContent className='min-w-44' />} />
        <Area
          dataKey={series.key}
          type='linear'
          stroke={series.color}
          strokeWidth={2}
          fill={series.color}
          fillOpacity={0.15}
        />
      </AreaChart>
    </ChartContainer>
  );
}

/** A few measures over time, side by side on one scale. */
export function Lines({ series, rows }: { series: Series[]; rows: Row[] }) {
  const { linked, open } = useOpen();
  return (
    <ChartContainer config={config(series)} className='aspect-auto h-56 w-full'>
      <LineChart data={rows} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey='name' tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
        <ChartTooltip content={<ChartTooltipContent className='min-w-44' />} />
        {series.map((one, index) => (
          <Line
            key={one.key}
            dataKey={one.key}
            // Dashed after the first, so that equal figures do not hide one another.
            strokeDasharray={index ? '6 5' : undefined}
            type='linear'
            stroke={one.color}
            strokeWidth={2}
            dot={false}
            // The dot under the pointer is the part that is clicked. It is drawn here because
            // the chart hands its own click handler the settings of the dot, not the point.
            activeDot={(dot: { cx?: number; cy?: number; index?: number }) => (
              <circle
                key={one.key}
                cx={dot.cx}
                cy={dot.cy}
                r={5}
                fill={one.color}
                stroke='var(--card)'
                strokeWidth={2}
                className={linked ? 'cursor-pointer' : undefined}
                onClick={() => open(dot.index!, one.key)}
              />
            )}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}

/** Moments as a grid of weekday (Monday first) by hour, in the reader's own time zone. */
export function weekdayHours(items: { at: string; count: number }[], language: string) {
  const slots = new Map<string, number>();
  for (const { at, count } of items) {
    const when = new Date(at);
    const key = `${(when.getDay() + 6) % 7}|${when.getHours()}`;
    slots.set(key, (slots.get(key) ?? 0) + count);
  }
  return {
    // 1 to 7 January 2024 ran Monday to Sunday.
    rows: Array.from({ length: 7 }, (_, index) => ({
      key: String(index),
      label: new Date(2024, 0, index + 1).toLocaleDateString(language, { weekday: 'short' })
    })),
    columns: [...new Set([...slots.keys()].map((key) => Number(key.split('|')[1])))]
      .sort((a, b) => a - b)
      .map((hour) => ({ key: String(hour), label: `${String(hour).padStart(2, '0')}:00` })),
    value: (row: string, column: string) => slots.get(`${row}|${column}`) ?? 0
  };
}

/** Parts of one whole, with the whole in the middle. Each part is one series. */
export function Donut({ series, row, unit }: { series: Series[]; row: Row; unit: string }) {
  const { linked, open } = useOpen();
  const parts = series.map((one) => ({ ...one, value: Number(row[one.key]), fill: one.color }));
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  return (
    <div className='relative'>
      <ChartContainer config={config(series)} className='mx-auto aspect-square h-56'>
        <PieChart accessibilityLayer>
          <ChartTooltip content={<ChartTooltipContent nameKey='key' hideLabel />} />
          <Pie
            data={parts}
            dataKey='value'
            nameKey='name'
            innerRadius={68}
            outerRadius={96}
            stroke='var(--card)'
            strokeWidth={2}
            cursor={linked ? 'pointer' : undefined}
            onClick={(slice) => open(0, (slice.payload as { key: string }).key)}
          />
        </PieChart>
      </ChartContainer>
      <div className='pointer-events-none absolute inset-0 flex flex-col items-center justify-center'>
        <span className='text-2xl font-semibold tabular-nums'>{total.toLocaleString()}</span>
        <span className='text-muted-foreground text-xs'>{unit}</span>
      </div>
    </div>
  );
}

/** A titled grid of counts: darker means more, and every figure is printed in its cell. */
export function HeatGrid({
  title,
  description,
  empty,
  rows,
  columns,
  value,
  link
}: {
  title: string;
  description: string;
  empty: string;
  rows: { key: string; label: string }[];
  columns: { key: string; label: string }[];
  value: (row: string, column: string) => number;
  /** Makes each filled cell open the records it counted. */
  link?: (row: string, column: string) => string | undefined;
}) {
  const most = Math.max(0, ...rows.flatMap((r) => columns.map((c) => value(r.key, c.key))));
  return (
    <Card role='group' aria-label={title}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {!most ? (
          <p className='text-muted-foreground text-sm'>{empty}</p>
        ) : (
          <div className='overflow-x-auto'>
            <table aria-label={title} className='w-full border-separate border-spacing-0.5 text-xs'>
              <thead>
                <tr className='text-muted-foreground'>
                  <th scope='col'>
                    <span className='sr-only'>{title}</span>
                  </th>
                  {columns.map((column) => (
                    <th key={column.key} scope='col' className='font-medium whitespace-nowrap'>
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key}>
                    <th
                      scope='row'
                      className='text-muted-foreground max-w-48 truncate pr-2 text-left font-normal'
                    >
                      {row.label}
                    </th>
                    {columns.map((column) => {
                      const count = value(row.key, column.key);
                      // Capped so that the figure stays readable on top.
                      const share = count ? 12 + (count / most) * 38 : 4;
                      const to = count ? link?.(row.key, column.key) : undefined;
                      return (
                        <td
                          key={column.key}
                          title={`${row.label}, ${column.label}: ${count}`}
                          className='h-7 min-w-8 rounded-sm text-center tabular-nums'
                          style={{
                            backgroundColor: `color-mix(in oklab, var(--brand) ${share}%, transparent)`
                          }}
                        >
                          {to ? (
                            <Link
                              href={to}
                              aria-label={`${row.label}, ${column.label}: ${count}`}
                              className='flex size-full items-center justify-center rounded-sm hover:underline'
                            >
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
        )}
      </CardContent>
    </Card>
  );
}
