'use client';

import { useQueryState } from 'nuqs';

type Value = string | number | boolean | undefined | null | string[];

/**
 * The address of a list showing only what one part of a graph counted. `params` are the
 * list's own API filters; `label` says what was chosen. The API decides who may see it.
 */
export function drill(page: string, params: Record<string, Value>, label: string) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === false) continue;
    for (const one of Array.isArray(value) ? value : [value]) query.append(key, String(one));
  }
  return `${page}?${new URLSearchParams({ drill: query.toString(), label })}`;
}

/** Read by a list opened from a graph. */
export function useDrill() {
  const [wanted, setWanted] = useQueryState('drill');
  const [label, setLabel] = useQueryState('label');
  const query = new URLSearchParams(wanted ?? '');
  // The list pages itself.
  query.delete('limit');
  query.delete('cursor');
  return {
    active: wanted !== null,
    query: query.toString(),
    label: label ?? '',
    clear: () => {
      void setWanted(null);
      void setLabel(null);
    }
  };
}

/** The filters of a drill, followed by the list's paging. */
export function drillPath(
  path: string,
  query: string,
  cursor?: { size: number; cursor?: string }
) {
  const params = new URLSearchParams(query);
  if (cursor) {
    params.set('limit', String(cursor.size));
    if (cursor.cursor) params.set('cursor', cursor.cursor);
  }
  return `${path}?${params}`;
}

/** The reader's time zone, for a cell of a weekday-by-hour grid. */
export const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
