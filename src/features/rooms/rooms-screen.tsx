'use client';

import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { Page } from '@/components/page';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Room } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { CamerasTab } from './cameras-tab';
import { RoomsTab } from './rooms-tab';

const TABS = ['rooms', 'cameras'] as const;

/** SCR-12, and the registry of every camera. */
export function RoomsScreen() {
  const { t } = useTranslation();
  const rooms = useApi<{ items: Room[] }>('/classrooms');
  const [tab, setTab] = useQueryState('tab', parseAsStringLiteral(TABS).withDefault('rooms'));
  const [adding, setAdding] = useState(false);
  const done = () => setAdding(false);

  return (
    <Page
      roles={['ADMIN']}
      title={t('rooms.heading')}
      description={t('rooms.description')}
      action={
        <Button
          onClick={() => setAdding(true)}
          disabled={tab === 'cameras' && !rooms.data?.items.length}
        >
          <Icons.add /> {t(tab === 'rooms' ? 'rooms.new' : 'cameras.new')}
        </Button>
      }
    >
      <Tabs
        value={tab}
        onValueChange={(value) => {
          done();
          void setTab(value as (typeof TABS)[number]);
        }}
        className='flex flex-1 flex-col gap-4'
      >
        <TabsList>
          <TabsTrigger value='rooms'>{t('rooms.tab')}</TabsTrigger>
          <TabsTrigger value='cameras'>{t('rooms.cameras')}</TabsTrigger>
        </TabsList>
        <TabsContent value='rooms' className='flex flex-1 flex-col'>
          <RoomsTab
            rooms={rooms.data?.items}
            loading={rooms.loading}
            error={rooms.error}
            reload={rooms.reload}
            adding={adding && tab === 'rooms'}
            onAdded={done}
          />
        </TabsContent>
        <TabsContent value='cameras' className='flex flex-1 flex-col'>
          <CamerasTab
            rooms={rooms.data?.items}
            adding={adding && tab === 'cameras'}
            onAdded={done}
          />
        </TabsContent>
      </Tabs>
    </Page>
  );
}
