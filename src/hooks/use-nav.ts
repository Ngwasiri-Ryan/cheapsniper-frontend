'use client';

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { navGroups } from '@/config/nav-config';
import { useAuth } from '@/features/auth/auth-provider';
import type { NavGroup } from '@/types';

/** The menu of the signed-in person, in their language. For show only: the API decides. */
export function useNavGroups(): NavGroup[] {
  const { roles } = useAuth();
  const { t } = useTranslation();
  return useMemo(
    () =>
      navGroups
        .map((group) => ({
          label: t(group.label),
          items: group.items
            .filter((item) => !item.access || item.access.some((role) => roles.includes(role)))
            .map((item) => ({
              ...item,
              title: t(item.title),
              // A page a role may not open is not offered to it.
              items: item.items
                ?.filter(
                  (child) => !child.access || child.access.some((role) => roles.includes(role))
                )
                .map((child) => ({ ...child, title: t(child.title) }))
            }))
        }))
        .filter((group) => group.items.length > 0),
    [roles, t]
  );
}
