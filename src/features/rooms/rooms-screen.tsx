'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { Page } from '@/components/page';
import { Button } from '@/components/ui/button';
import type { Room } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { CamerasTab } from './cameras-tab';
import { RoomsTab } from './rooms-tab';

/** SCR-12: the list of rooms, or the registry of every camera. */
export function RoomsScreen({ show }: { show: 'rooms' | 'cameras' }) {
  const { t } = useTranslation();
  const rooms = useApi<{ items: Room[] }>('/classrooms');
  const [adding, setAdding] = useState(false);
  const done = () => setAdding(false);
  const list = show === 'rooms';

  return (
    <Page
      roles={['ADMIN']}
      icon={list ? Icons.workspace : Icons.video}
      title={t(list ? 'rooms.tab' : 'rooms.cameras')}
      description={t(list ? 'rooms.description' : 'rooms.camerasDescription')}
      action={
        // A camera needs a room to watch, so the button appears once there is one.
        (list || !!rooms.data?.items.length) && (
          <Button onClick={() => setAdding(true)}>
            <Icons.add /> {t(list ? 'rooms.new' : 'cameras.new')}
          </Button>
        )
      }
    >
      {list ? (
        <RoomsTab
          rooms={rooms.data?.items}
          loading={rooms.loading}
          error={rooms.error}
          reload={rooms.reload}
          adding={adding}
          onAdded={done}
        />
      ) : (
        <CamerasTab rooms={rooms.data?.items} adding={adding} onAdded={done} />
      )}
    </Page>
  );
}
