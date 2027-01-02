'use client';

import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { filterClass } from '@/components/filters';
import { Icons } from '@/components/icons';
import type { KpiProps } from '@/components/kpi';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import type { AttendanceFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';

export const ATTENDANCE_TONE = { ABSENT: 'bad', PRESENT: 'good', LEFT_EARLY: 'wait' } as const;

/** The figures behind every attendance page, narrowed to one programme if asked. */
export function useAttendance(narrow: (path: string) => string = (path) => path) {
  const [programme, setProgramme] = useState('');
  const figures = useApi<AttendanceFigures>(
    narrow(`/summary/attendance${programme && `?programme=${encodeURIComponent(programme)}`}`),
    true,
    30000
  );
  return { programme, setProgramme, figures };
}

export function ProgrammeFilter({
  value,
  onChange,
  programmes
}: {
  value: string;
  onChange: (value: string) => void;
  programmes: string[] | undefined;
}) {
  const { t } = useTranslation();
  return (
    <NativeSelect
      aria-label={t('students.programmeColumn')}
      className={filterClass(Boolean(value))}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <NativeSelectOption value=''>{t('students.anyProgramme')}</NativeSelectOption>
      {programmes?.map((name) => (
        <NativeSelectOption key={name} value={name}>
          {name}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}

export function attendanceKpis(data: AttendanceFigures | undefined, t: TFunction): KpiProps[] {
  const card = (
    key: 'expected' | 'present' | 'absent' | 'left_early' | 'by_face' | 'by_staff',
    icon: KpiProps['icon']
  ): KpiProps => ({
    label: t(`attendanceArea.kpi.${key}`),
    value: data ? data[key] : '—',
    context: t(`attendanceArea.kpi.${key}Help`),
    icon
  });
  return [
    card('expected', Icons.teams),
    card('present', Icons.circleCheck),
    card('absent', Icons.circleX),
    card('left_early', Icons.logout),
    card('by_face', Icons.user),
    card('by_staff', Icons.userPen)
  ];
}
