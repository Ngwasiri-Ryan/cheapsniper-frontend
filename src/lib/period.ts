'use client';

import { useQueryState } from 'nuqs';

export type Unit = 'day' | 'week' | 'month';
/** UTC days as YYYY-MM-DD, both included. Empty when not chosen. */
export type Period = { from: string; to: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The date range of an overview, kept in the address so that it can be shared. */
export function usePeriod() {
  const [from, setFrom] = useQueryState('from');
  const [to, setTo] = useQueryState('to');
  // An address can be typed by hand: anything else, or a range back to front, is ignored.
  const first = from && DAY.test(from) ? from : '';
  const last = to && DAY.test(to) && !(first && to < first) ? to : '';
  const period: Period = { from: first, to: last };
  const query = new URLSearchParams(Object.entries(period).filter(([, value]) => value)).toString();
  return {
    period,
    set: Boolean(query),
    change: (key: keyof Period, value: string) =>
      void (key === 'from' ? setFrom : setTo)(value || null),
    clear: () => {
      void setFrom(null);
      void setTo(null);
    },
    /** The path of a summary, narrowed to the range. */
    narrow: (path: string) => (query ? `${path}${path.includes('?') ? '&' : '?'}${query}` : path)
  };
}

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(day: string, count: number) {
  const date = utc(day);
  date.setUTCDate(date.getUTCDate() + count);
  return iso(date);
}

/** The moment a day starts, and the moment it is over. */
export const startOf = (day: string) => `${day}T00:00:00Z`;
export const endOf = (day: string) => `${addDays(day, 1)}T00:00:00Z`;

/** The range as two filters of a list that takes moments. */
export const moments = (period: Period, from = 'from', to = 'to') => ({
  [from]: period.from && startOf(period.from),
  [to]: period.to && endOf(period.to)
});

/** The days of one bucket of a graph that fall inside the range. */
export function bucketDays(start: string, unit: Unit, period: Period): Period {
  let last = start;
  if (unit === 'week') last = addDays(start, 6);
  if (unit === 'month') {
    const date = utc(start);
    date.setUTCMonth(date.getUTCMonth() + 1, 0);
    last = iso(date);
  }
  return {
    from: period.from > start ? period.from : start,
    to: period.to && period.to < last ? period.to : last
  };
}

/** What a bucket is called on an axis. */
export function bucketName(start: string, unit: Unit, language: string) {
  return new Date(`${start.slice(0, 10)}T12:00:00Z`).toLocaleDateString(
    language,
    unit === 'month' ? { month: 'short', year: '2-digit' } : { month: 'short', day: 'numeric' }
  );
}
