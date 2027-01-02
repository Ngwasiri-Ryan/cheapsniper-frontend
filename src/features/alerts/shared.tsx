'use client';

import { useTranslation } from 'react-i18next';
import type { Tone } from '@/components/status-dot';
import type { Alert } from '@/lib/api-types';

export const SEVERITY_TONE: Record<Alert['severity'], Tone> = {
  HIGH: 'bad',
  MEDIUM: 'wait',
  LOW: 'off'
};
export const STATUS_TONE: Record<Alert['status'], Tone> = {
  NEW: 'info',
  ACKNOWLEDGED: 'wait',
  DISMISSED: 'off',
  ESCALATED: 'bad'
};

export const clock = (at: string) => new Date(at).toLocaleTimeString();
export const isOpen = (alert: Alert) => alert.status === 'NEW' || alert.status === 'ACKNOWLEDGED';

export function Picture({
  id,
  alt,
  className
}: {
  id: string | null;
  alt: string;
  className: string;
}) {
  const { t } = useTranslation();
  if (!id) {
    return (
      <span
        className={`${className} bg-muted text-muted-foreground flex items-center justify-center text-center text-xs`}
      >
        {t('alerts.noPicture')}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- private, never cached or resized
    <img
      src={`/api/v1/evidence/${id}/content`}
      alt={alt}
      className={`${className} bg-muted object-contain`}
    />
  );
}

/** "Phone seen", or for a note by hand what the person said it was. */
export function useAlertTitle() {
  const { t } = useTranslation();
  return (alert: Pick<Alert, 'type' | 'observed_type'>) =>
    alert.type === 'MANUAL'
      ? t(`alerts.noted.${alert.observed_type ?? 'OTHER'}`)
      : t(`alerts.type.${alert.type}`);
}
