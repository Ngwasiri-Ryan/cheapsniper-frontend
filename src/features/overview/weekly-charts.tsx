'use client';

import { useTranslation } from 'react-i18next';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart';
import type { ExamSummary } from '@/lib/api-types';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const WEEKS = 8;

type Week = { week: string; exams: number; places: number };

/**
 * Seven-day blocks counted from `now`. `exams` is in start order; when the API had more than it
 * sent (`truncated`), blocks that may be missing some are left out rather than shown too low.
 */
function byWeek(exams: ExamSummary[], now: number, truncated: boolean): Week[] {
  const last = truncated ? Date.parse(exams.at(-1)!.starts_at) : Infinity;
  return Array.from({ length: WEEKS }, (_, index) => now + index * WEEK_MS)
    .filter((from) => from + WEEK_MS <= last)
    .map((from) => {
      const inside = exams.filter((exam) => {
        const starts = Date.parse(exam.starts_at);
        return starts >= from && starts < from + WEEK_MS;
      });
      return {
        week: new Date(from).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        exams: inside.length,
        places: inside.reduce((sum, exam) => sum + exam.student_count, 0)
      };
    });
}

function WeeklyChart({
  title,
  unit,
  data,
  field
}: {
  title: string;
  unit: string;
  data: Week[];
  field: 'exams' | 'places';
}) {
  const { t } = useTranslation();
  const config = { [field]: { label: unit, color: 'var(--brand)' } } satisfies ChartConfig;
  return (
    <Card role='group' aria-label={title}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{t('overview.byWeek')}</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={config} className='aspect-auto h-48 w-full'>
          <BarChart data={data} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey='week' tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  className='min-w-44'
                  labelFormatter={(_, items) =>
                    t('overview.weekFrom', { date: items[0]?.payload.week })
                  }
                />
              }
            />
            <Bar
              dataKey={field}
              fill={`var(--color-${field})`}
              radius={[4, 4, 0, 0]}
              maxBarSize={24}
            />
          </BarChart>
        </ChartContainer>
        {/* The same figures for screen readers. */}
        <table className='sr-only'>
          <caption>{title}</caption>
          <tbody>
            {data.map((row) => (
              <tr key={row.week}>
                <th scope='row'>{t('overview.weekFrom', { date: row.week })}</th>
                <td>{row[field]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

export function WeeklyCharts({
  exams,
  now,
  truncated
}: {
  exams: ExamSummary[];
  now: number;
  truncated: boolean;
}) {
  const { t } = useTranslation();
  if (!exams.length) return null;
  const data = byWeek(exams, now, truncated);
  if (!data.length) return null;
  return (
    <div className='grid gap-4 lg:grid-cols-2'>
      <WeeklyChart
        title={t('overview.examsByWeek')}
        data={data}
        unit={t('exams.heading')}
        field='exams'
      />
      <WeeklyChart
        title={t('overview.placesByWeek')}
        data={data}
        unit={t('overview.places')}
        field='places'
      />
    </div>
  );
}
