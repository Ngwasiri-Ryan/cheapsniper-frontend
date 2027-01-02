'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/load-error';
import { StatusDot } from '@/components/status-dot';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertView, type Opened } from '@/features/alerts/alert-dialog';
import { ManualNote } from '@/features/alerts/manual-note';
import { clock, Picture, SEVERITY_TONE, useAlertTitle } from '@/features/alerts/shared';
import type { AlertPage } from '@/lib/api-types';
import { api } from '@/lib/api';
import { ifMatch, useApi, useRun } from '@/lib/queries';

/** A short tone made in the browser, so there is no sound file to fetch. */
function beep() {
  const audio = new AudioContext();
  const tone = audio.createOscillator();
  tone.connect(audio.destination);
  tone.frequency.value = 880;
  tone.start();
  tone.stop(audio.currentTime + 0.2);
  tone.onended = () => void audio.close();
}

/**
 * The room's alerts: the open ones, worst and oldest first, or all of them, latest first.
 * J and K move, A takes, D dismisses, E opens a case (SCR-04). Observations only (BR-14).
 */
export function AlertsPanel({ examRoomId, running }: { examRoomId: string; running: boolean }) {
  const { t } = useTranslation();
  const run = useRun();
  const title = useAlertTitle();
  const [all, setAll] = useState(false);
  const [sound, setSound] = useState(false);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [at, setAt] = useState(0);
  const query = all ? 'sort=-last_event_at' : 'sort=severity&status=NEW&status=ACKNOWLEDGED';
  const alerts = useApi<AlertPage>(
    `/alerts?exam_room_id=${examRoomId}&${query}&limit=100`,
    true,
    2000
  );
  const items = alerts.data?.items ?? [];
  const chosen = Math.min(at, Math.max(0, items.length - 1));

  // A sound for an alert that was not here before, once sound is switched on.
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!alerts.data) return;
    const fresh = alerts.data.items.filter((a) => a.status === 'NEW' && !known.current?.has(a.id));
    if (sound && known.current && fresh.length > 0) beep();
    known.current = new Set(alerts.data.items.map((a) => a.id));
  }, [alerts.data, sound]);

  useEffect(() => {
    function key(event: KeyboardEvent) {
      const busy = (event.target as HTMLElement).closest(
        'input, textarea, select, [role="dialog"]'
      );
      if (busy || opened || event.ctrlKey || event.metaKey || event.altKey) return;
      const alert = items[chosen];
      if (event.key === 'j') setAt(Math.min(chosen + 1, items.length - 1));
      if (event.key === 'k') setAt(Math.max(chosen - 1, 0));
      if (!alert) return;
      if (event.key === 'a' && alert.status === 'NEW') {
        void run(() =>
          api(`/alerts/${alert.id}/acknowledge`, {
            method: 'POST',
            headers: ifMatch(alert.version)
          })
        );
      }
      if (event.key === 'd') setOpened({ id: alert.id, form: 'dismiss' });
      if (event.key === 'e') setOpened({ id: alert.id, form: 'escalate' });
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  return (
    <Card role='region' aria-label={t('alerts.heading')} className='self-start'>
      <CardHeader className='gap-3'>
        <CardTitle>
          {t('alerts.heading')}
          {alerts.data ? ` (${alerts.data.total})` : ''}
        </CardTitle>
        <div className='flex flex-wrap gap-2'>
          {running && <ManualNote examRoomId={examRoomId} />}
          <Button size='sm' variant='ghost' aria-pressed={all} onClick={() => setAll(!all)}>
            {t(all ? 'alerts.openOnly' : 'alerts.showAll')}
          </Button>
          <Button size='sm' variant='ghost' aria-pressed={sound} onClick={() => setSound(!sound)}>
            {t(sound ? 'alerts.soundOff' : 'alerts.soundOn')}
          </Button>
        </div>
      </CardHeader>
      <CardContent aria-live='polite'>
        {alerts.error ? (
          <LoadError error={alerts.error} onRetry={alerts.reload} />
        ) : !alerts.data ? (
          <Skeleton className='h-24 w-full' />
        ) : items.length === 0 ? (
          <p className='text-muted-foreground text-sm'>
            {t(all ? 'alerts.none' : 'alerts.noneOpen')}
          </p>
        ) : (
          <ul className='flex max-h-[70vh] flex-col gap-2 overflow-y-auto'>
            {items.map((alert, index) => (
              <li key={alert.id}>
                <button
                  type='button'
                  aria-current={index === chosen}
                  onClick={() => {
                    setAt(index);
                    setOpened({ id: alert.id });
                  }}
                  className='hover:bg-muted aria-current:border-brand flex w-full gap-3 rounded-md border p-2 text-left text-sm'
                >
                  <Picture id={alert.picture_id} alt='' className='h-14 w-20 shrink-0 rounded' />
                  <span className='flex min-w-0 flex-col'>
                    <StatusDot tone={SEVERITY_TONE[alert.severity]} className='font-medium'>
                      {title(alert)}
                    </StatusDot>
                    <span className='text-muted-foreground truncate'>
                      {[clock(alert.last_event_at), alert.student?.full_name ?? alert.camera_label]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span className='text-muted-foreground'>
                      {[
                        t(`alerts.status.${alert.status}`),
                        alert.event_count > 1 && t('alerts.times', { count: alert.event_count })
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {items.length > 0 && (
          <p className='text-muted-foreground mt-2 text-xs'>{t('alerts.keys')}</p>
        )}
      </CardContent>
      <AlertView opened={opened} onClose={() => setOpened(null)} />
    </Card>
  );
}
